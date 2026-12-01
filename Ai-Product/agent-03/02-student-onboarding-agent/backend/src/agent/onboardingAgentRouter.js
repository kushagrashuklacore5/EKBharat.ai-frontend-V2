'use strict';

const express = require('express');
const multer = require('multer');
const { onboardingAgentLoop, sessionStore, getSession } = require('./onboardingAgentLoop');
const { createOnboardingTools } = require('./onboardingTools');
const { createLLMProvider } = require('../llm/createLLMProvider');
const { loadLlmConfig } = require('../config');
const {
  persistUploadedFile,
  recordAuthenticatedApproval,
  computeExecutionPlanHash,
  loadDurableSession,
  saveDurableSession,
} = require('./agentDurableStore');

// In-memory notifications store
const notificationsStore = new Map();

function addNotification(userId, notif) {
  const uid = String(userId);
  if (!notificationsStore.has(uid)) notificationsStore.set(uid, []);
  notificationsStore.get(uid).unshift({
    ...notif,
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

function createOnboardingAgentRouter({ sql, groqApiKey, createJobFromBuffer, jobService }) {
  const router = express.Router();

  // Centralized session ownership and tenant validation helper
  async function getAndValidateSession(sessionId, user) {
    if (!user || !user.universityId) {
      const err = new Error('Tenant university context is required.');
      err.code = 'TENANT_MISMATCH';
      err.statusCode = 403;
      throw err;
    }

    const durable = await loadDurableSession(sql, sessionId);

    // If session exists in durable DB, stored university_id is authoritative
    if (durable.storedInDb) {
      if (!durable.universityId || Number(durable.universityId) !== Number(user.universityId)) {
        const err = new Error('Unauthorized access to session in another tenant.');
        err.code = 'TENANT_MISMATCH';
        err.statusCode = 403;
        throw err;
      }
    }

    // Check in-memory session if loaded
    if (sessionStore.has(sessionId)) {
      const mem = sessionStore.get(sessionId);
      if (mem.universityId && Number(mem.universityId) !== Number(user.universityId)) {
        const err = new Error('Unauthorized access to session in another tenant.');
        err.code = 'TENANT_MISMATCH';
        err.statusCode = 403;
        throw err;
      }
    }

    const session = getSession(sessionId);
    session.universityId = durable.storedInDb ? durable.universityId : Number(user.universityId);
    session.userId = durable.storedInDb ? (durable.userId || String(user.userId)) : String(user.userId);

    // Hydrate in-memory state from durable store
    if (durable.storedInDb) {
      if (!session.currentMapping && durable.currentMapping) session.currentMapping = durable.currentMapping;
      if (!session.executionPlan && durable.executionPlan) session.executionPlan = durable.executionPlan;
      if (!session.currentFile && durable.currentFile) session.currentFile = durable.currentFile;
      if (durable.approvedActions?.length) {
        session.approvedActions = Array.from(new Set([...(session.approvedActions || []), ...durable.approvedActions]));
      }
      if (!session.pendingProposal && durable.pendingProposal) session.pendingProposal = durable.pendingProposal;
      if (durable.uploadedFiles) {
        session.uploadedFiles = session.uploadedFiles || {};
        for (const [k, v] of Object.entries(durable.uploadedFiles)) {
          if (!session.uploadedFiles[k]) session.uploadedFiles[k] = v;
        }
      }
    } else {
      await saveDurableSession(sql, session).catch(() => {});
    }

    sessionStore.set(sessionId, session);
    return { session, durable };
  }

  // 1. SSE Chat Endpoint
  router.post('/chat', express.json({ limit: '10mb' }), async (req, res) => {
    const { message, sessionId: clientSessionId, uploadedFileData, currentReview, linkedJobId } = req.body || {};
    const user = req.user;

    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admins only.' } });
    }

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Message is required.' } });
    }

    const sessionId = clientSessionId || `${user.userId}_${user.universityId}`;
    let session;
    try {
      const validated = await getAndValidateSession(sessionId, user);
      session = validated.session;
    } catch (valErr) {
      return res.status(valErr.statusCode || 403).json({
        error: { code: valErr.code || 'TENANT_MISMATCH', message: valErr.message }
      });
    }

    if (linkedJobId && !session.linkedJobId) {
      session.linkedJobId = linkedJobId;
      sessionStore.set(sessionId, session);
    }

    // Bidirectional sync: pull any newer mapping decisions from manual UI's jobService
    if (session.linkedJobId && jobService) {
      try {
        const rev = await jobService.getReview(session.linkedJobId);
        const cols = Array.isArray(rev?.columns)
          ? rev.columns
          : Array.isArray(rev?.mappings)
            ? rev.mappings
            : [];

        if (cols.length > 0) {
          session.currentMapping = session.currentMapping || { guard: { mapping: [] }, unresolvedColumns: [], skippedColumns: [] };
          session.currentMapping.guard = session.currentMapping.guard || { mapping: [] };

          const currentJobVersion = typeof rev.version === 'number' ? rev.version : 1;
          const lastSynced = session.syncedJobVersion || 0;

          // Only hydrate if this is the first sync or the wizard has advanced to a higher version
          if (!session.syncedJobVersion || currentJobVersion > lastSynced) {
            const existingMappings = new Map((session.currentMapping.guard.mapping || []).map(m => [m.sourceColumn, m]));
            const unresolved = new Set((session.currentMapping.unresolvedColumns || []).map(c => typeof c === 'string' ? c : c?.sourceColumn));

            for (const col of cols) {
              const colName = col.sourceColumn || col.name;
              if (!colName) continue;

              const isMapped = col.status === 'mapped' && col.targetField && col.targetField !== 'skip';
              const isSkipped = col.status === 'skipped' || col.targetField === 'skip';

              if (isMapped) {
                existingMappings.set(colName, {
                  sourceColumn: colName,
                  targetField: col.targetField,
                  confidence: typeof col.confidence === 'number' ? col.confidence : 1.0,
                  source: col.decidedBy === 'human' ? 'manual_ui_sync' : 'wizard_sync',
                });
                unresolved.delete(colName);
              } else if (isSkipped) {
                existingMappings.set(colName, {
                  sourceColumn: colName,
                  targetField: 'skip',
                  confidence: 1.0,
                  source: 'manual_ui_sync',
                });
                unresolved.delete(colName);
              } else {
                // unmapped or ambiguous in wizard
                if (!existingMappings.has(colName)) {
                  unresolved.add(colName);
                }
              }
            }

            session.currentMapping.guard.mapping = Array.from(existingMappings.values());
            session.currentMapping.unresolvedColumns = Array.from(unresolved);
            session.syncedJobVersion = currentJobVersion;
            sessionStore.set(sessionId, session);
          }
        }
      } catch (syncErr) {
        // Non-fatal: do not crash if jobService getReview fails or is missing
      }
    }

    // Sync state from manual wizard if provided directly
    if (currentReview?.columns && Array.isArray(currentReview.columns)) {
      session.currentMapping = session.currentMapping || { guard: { mapping: [] }, unresolvedColumns: [] };
      const currentMappings = currentReview.columns
        .filter(c => c.targetField && c.targetField !== 'skip')
        .map(c => ({ sourceColumn: c.sourceColumn, targetField: c.targetField, confidence: 1.0, source: 'manual_sync' }));
      const unmapped = currentReview.columns
        .filter(c => !c.targetField || c.targetField === 'skip')
        .map(c => c.sourceColumn);

      session.currentMapping.guard = { mapping: currentMappings };
      session.currentMapping.unresolvedColumns = unmapped;
      sessionStore.set(sessionId, session);
    }

    // Base64 direct file attachment handling with persistent disk storage
    if (uploadedFileData?.name && uploadedFileData?.data) {
      try {
        const buffer = Buffer.from(uploadedFileData.data, 'base64');
        await persistUploadedFile(sql, {
          sessionId,
          universityId: user.universityId,
          userId: String(user.userId),
          fileName: uploadedFileData.name,
          buffer,
        });
        session.uploadedFiles = session.uploadedFiles || {};
        session.uploadedFiles[uploadedFileData.name] = buffer;
        session.currentFile = uploadedFileData.name;

        // Bridge: create linked import job in manual wizard's store if not already linked
        if (createJobFromBuffer && !session.linkedJobId) {
          try {
            const review = await createJobFromBuffer(buffer, {
              fileName: uploadedFileData.name,
              universityId: user.universityId,
              userId: user.userId,
            });
            const resolvedJobId = review?.jobId || review?.id || null;
            if (resolvedJobId) {
              session.linkedJobId = resolvedJobId;
            }
          } catch (jobErr) {
            console.warn('[onboardingAgentRouter] Failed to create linked job from base64 upload:', jobErr.message);
          }
        }

        sessionStore.set(sessionId, session);
      } catch (fileErr) {
        console.error('[onboardingAgentRouter] Error storing base64 file:', fileErr.message);
        return res.status(fileErr.statusCode || 400).json({
          error: { code: fileErr.code || 'BAD_REQUEST', message: fileErr.message }
        });
      }
    }

    // SSE headers setup
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const sendEvent = (data) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const llmConf = loadLlmConfig(process.env);
      const { provider: llmProvider } = createLLMProvider(llmConf);
      const tools = createOnboardingTools({ sql, llmProvider, sessionStore, jobService });
      const generator = onboardingAgentLoop({
        message: message.trim(),
        sessionId,
        universityId: user.universityId,
        userId: String(user.userId),
        sql,
        groqApiKey,
        tools,
        jobService,
      });

      for await (const evt of generator) {
        sendEvent(evt);
      }
    } catch (err) {
      sendEvent({ type: 'error', message: err.message || 'Onboarding agent error occurred.' });
    }

    sendEvent({ type: 'done' });
    res.end();
  });

  // 2. File Upload via multipart form with persistent disk storage
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 },
  }).single('file');

  router.post('/upload', (req, res) => {
    upload(req, res, async (err) => {
      if (err) return res.status(400).json({ error: { message: err.message } });
      if (!req.file) return res.status(400).json({ error: { message: 'No file provided.' } });

      const user = req.user;
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admins only.' } });
      }

      const sessionId = req.body?.sessionId || `${user.userId}_${user.universityId}`;
      let session;
      try {
        const validated = await getAndValidateSession(sessionId, user);
        session = validated.session;
      } catch (valErr) {
        return res.status(valErr.statusCode || 403).json({
          error: { code: valErr.code || 'TENANT_MISMATCH', message: valErr.message }
        });
      }

      try {
        await persistUploadedFile(sql, {
          sessionId,
          universityId: user.universityId,
          userId: String(user.userId),
          fileName: req.file.originalname,
          buffer: req.file.buffer,
          mimeType: req.file.mimetype,
        });
      } catch (persistErr) {
        return res.status(persistErr.statusCode || 400).json({
          error: { code: persistErr.code || 'BAD_REQUEST', message: persistErr.message }
        });
      }

      session.uploadedFiles = session.uploadedFiles || {};
      session.uploadedFiles[req.file.originalname] = req.file.buffer;
      session.currentFile = req.file.originalname;
      sessionStore.set(sessionId, session);

      // ── Bridge: create an import_job in the manual wizard's store ──────────
      let linkedJobId = session.linkedJobId || null;
      if (createJobFromBuffer) {
        try {
          const review = await createJobFromBuffer(req.file.buffer, {
            fileName: req.file.originalname,
            universityId: user.universityId,
          });
          const resolvedJobId = review?.jobId || review?.id || null;
          if (resolvedJobId) {
            linkedJobId = resolvedJobId;
            session.linkedJobId = linkedJobId;
            sessionStore.set(sessionId, session);
          }
        } catch (jobErr) {
          // Non-fatal: log the error but don't fail the upload; manual UI can still create its own job
          console.warn('[onboardingAgentRouter] Could not create linked import_job:', jobErr.message);
        }
      }

      addNotification(user.userId, {
        title: 'File Uploaded',
        message: `Uploaded ${req.file.originalname} (${(req.file.size / 1024).toFixed(1)} KB)`,
      });

      res.json({
        ok: true,
        fileName: req.file.originalname,
        size: req.file.size,
        sessionId,
        linkedJobId,
      });
    });
  });

  // 3. Dedicated Authenticated Administrative Approval Endpoint (POST /api/agent/approve)
  router.post('/approve', express.json(), async (req, res) => {
    const user = req.user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only authorized administrators can approve execution plans.' } });
    }

    const { sessionId: clientSessionId, proposalId, planHash } = req.body || {};
    const sessionId = clientSessionId || `${user.userId}_${user.universityId}`;

    let session;
    try {
      const validated = await getAndValidateSession(sessionId, user);
      session = validated.session;
    } catch (valErr) {
      return res.status(valErr.statusCode || 403).json({
        error: { code: valErr.code || 'TENANT_MISMATCH', message: valErr.message }
      });
    }

    if (!session.executionPlan) {
      return res.status(400).json({ error: { code: 'NO_PLAN', message: 'No execution plan found to approve for this session.' } });
    }

    // Recompute current execution plan hash
    const rows = session.currentMapping?.canonicalRows || [];
    const mappings = (session.currentMapping?.guard?.mapping || []).filter(m => m.targetField !== 'skip');
    const currentHash = computeExecutionPlanHash({
      willImport: session.executionPlan.willImport,
      canonicalRows: rows,
      mappings,
    });

    if (planHash && planHash !== currentHash) {
      return res.status(409).json({
        error: {
          code: 'PLAN_HASH_MISMATCH',
          message: 'The execution plan has changed since this approval was initiated. Please review the updated plan.',
          expectedHash: currentHash,
          providedHash: planHash,
        },
      });
    }

    if (proposalId && session.executionPlan.proposalId && proposalId !== session.executionPlan.proposalId) {
      return res.status(409).json({
        error: {
          code: 'PROPOSAL_ID_MISMATCH',
          message: 'The proposal ID is stale or has been superseded by a newer proposal.',
        },
      });
    }

    const effectiveHash = currentHash || session.executionPlan.planHash;
    const effectivePropId = session.executionPlan.proposalId || proposalId || `prop_${Date.now()}`;
    const effectiveVersion = session.executionPlan.version || 1;

    const record = await recordAuthenticatedApproval(sql, {
      sessionId,
      universityId: user.universityId,
      userId: String(user.userId),
      proposalId: effectivePropId,
      proposalVersion: effectiveVersion,
      planHash: effectiveHash,
    });

    session.approvedActions = session.approvedActions || [];
    if (!session.approvedActions.includes('execute_import')) {
      session.approvedActions.push('execute_import');
    }
    session.approvedPlanHash = effectiveHash;
    sessionStore.set(sessionId, session);

    addNotification(user.userId, {
      title: 'Import Plan Approved',
      message: `Approved execution plan (${session.executionPlan.willImport || 0} students). Ready for execution.`,
    });

    return res.json({
      ok: true,
      sessionId,
      proposalId: effectivePropId,
      proposalVersion: effectiveVersion,
      planHash: effectiveHash,
      approvedAt: record.approvedAt,
      message: 'Plan successfully approved and cryptographically bound in database.',
    });
  });

  // 4. Notifications Endpoints
  router.get('/notifications', (req, res) => {
    const uid = String(req.user?.userId);
    res.json({ notifications: notificationsStore.get(uid) || [] });
  });

  router.post('/notifications/read', express.json(), (req, res) => {
    const uid = String(req.user?.userId);
    const notifs = notificationsStore.get(uid) || [];
    notifs.forEach((n) => { n.read = true; });
    res.json({ ok: true });
  });

  return { router, addNotification };
}

module.exports = { createOnboardingAgentRouter };
