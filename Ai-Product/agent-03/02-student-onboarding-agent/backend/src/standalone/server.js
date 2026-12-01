'use strict';
/**
 * Standalone host for the Student Onboarding Agent (full import flow, not just parsing).
 *
 * Replaces what the LMS provided around the module (server/routes/onboardingRoutes.js):
 *   LMS PostgreSQL (dbAsync.moduleDatabase)     -> embedded PostgreSQL (PGlite), same SQL
 *   LMS login + JWT (authMiddleware)            -> /api/auth/login with its own JWT (SOA_JWT_SECRET)
 *   requireTenant                               -> requireTenant below
 *   LMS SMTP (services/onboardingEmailAdapter)  -> ./emailAdapters.js (SMTP via nodemailer, or a local outbox)
 *   LMS client pages                            -> frontend/ (the same React pages, built with Vite)
 *
 * The module (backend/src/**) is unchanged and mounted exactly as the LMS mounted it:
 *   /api/onboarding     behind auth + tenant; the router enforces admin-only and re-checks the admin in the DB
 *   /api/student-setup  public, rate-limited: a student sets their password from the emailed one-time link
 * The original module-only API (/health, /agent, /import) stays available under /module.
 */
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
require('dotenv').config({ path: path.join(ROOT, '.env'), quiet: true });

const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { createLmsOnboardingRouter, createStudentSetupRouter, onboardingErrorHandler } = require('../integration/lmsOnboarding');
const { createStudentSetupService } = require('../onboarding/StudentSetupService');
const { createLLMProvider } = require('../llm/createLLMProvider');
const { loadLlmConfig } = require('../config');
const { createApp: createModuleApp } = require('../app');
const { openEmbeddedDatabase } = require('./embeddedDatabase');
const { createEmailAdapter } = require('./emailAdapters');
const { seedDemoSchool, DEMO_ACCOUNTS, DEMO_PASSWORD } = require('./demoSeed');

const PORT = Number(process.env.SOA_PORT) || 5055;
const DEMO_MODE = process.env.SOA_DEMO_MODE !== 'false';
const DATA_DIR = process.env.SOA_DATA_DIR ? path.resolve(ROOT, process.env.SOA_DATA_DIR) : path.join(ROOT, 'data', 'db');

function jwtSecret() {
  const s = process.env.SOA_JWT_SECRET;
  if (s && s.length >= 32) return s;
  if (!DEMO_MODE) throw new Error('SOA_JWT_SECRET (32+ characters) is required when SOA_DEMO_MODE=false.');
  console.warn('[onboarding-agent] SOA_JWT_SECRET not set: using a random secret (sessions end when the server stops).');
  return require('crypto').randomBytes(48).toString('hex');
}

function createApp({ sql, secret, env = process.env }) {
  const app = express();

  // ---- auth (replaces the LMS session) ----
  const sign = (u) => jwt.sign({ userId: u.id, universityId: u.university_id, role: u.role, name: u.name, email: u.email }, secret, { expiresIn: '8h' });
  app.post('/api/auth/login', express.json({ limit: '4kb' }), async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'Email and password are required.' });
    const u = await sql.get('SELECT id, name, email, password, role, university_id FROM users WHERE LOWER(email) = LOWER(?)', [email.trim()]);
    if (!u || !(await bcrypt.compare(password, u.password))) return res.status(401).json({ error: 'Wrong email or password.' });
    res.json({ token: sign(u), user: { id: u.id, name: u.name, email: u.email, role: u.role, universityId: u.university_id } });
  });

  function requireAuth(req, res, next) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Please sign in.' } });
    try {
      const p = jwt.verify(m[1], secret);
      req.user = { userId: p.userId, universityId: p.universityId, role: p.role, name: p.name, email: p.email };
      return next();
    } catch (_e) {
      return res.status(401).json({ error: { code: 'SESSION_EXPIRED', message: 'Your session has ended. Please sign in again.' } });
    }
  }
  async function requireTenant(req, res, next) {
    const school = await sql.get('SELECT id FROM universities WHERE id = ?', [req.user.universityId]).catch(() => null);
    if (!school) return res.status(403).json({ error: { code: 'TENANT_MISMATCH', message: 'Unknown school.' } });
    return next();
  }

  app.get('/api/auth/me', requireAuth, (req, res) => res.json({ user: { id: req.user.userId, ...req.user } }));

  const llm = loadLlmConfig(env);
  const llmStatus = createLLMProvider(llm);
  app.get('/api/health', (req, res) => res.json({
    ok: true,
    product: 'student-onboarding-agent',
    ai: { provider: llm.provider, model: llm.provider === 'huggingface' ? llm.hfModel : llm.model || null, configured: Boolean(llmStatus.provider), reason: llmStatus.reason },
    email: emailMode,
  }));
  if (DEMO_MODE) app.get('/api/demo/accounts', (req, res) => res.json({ password: DEMO_PASSWORD, accounts: DEMO_ACCOUNTS }));

  // ---- the module, mounted as in the LMS (server/routes/onboardingRoutes.js) ----
  const emailAdapter = createEmailAdapter(env, { outboxDir: path.join(ROOT, 'data', 'outbox') });
  const emailEnabled = emailAdapter !== null;
  const emailMode = emailEnabled ? emailAdapter.name : 'off (temporary admin-set passwords)';
  const hashPassword = (plain) => bcrypt.hash(plain, 10);
  const setupService = createStudentSetupService({
    sql,
    hashPassword,
    emailAdapter: emailAdapter || { name: 'disabled', async send() { const e = new Error('EMAIL_NOT_CONFIGURED'); e.code = 'EMAIL_NOT_CONFIGURED'; throw e; } },
    setupUrl: env.SOA_STUDENT_SETUP_URL || `http://localhost:${PORT}/setup-password`,
  });

  // ---- Onboarding Autonomous AI Agent Routes ----
  const { createOnboardingAgentRouter } = require('../agent/onboardingAgentRouter');
  const groqKey = env.GROQ_API_KEY || env.SOA_GROQ_API_KEY || '';

  // Create the LMS onboarding router first so we can share its jobService bridge with the agent router.
  const { router: onboardingRouter, createJobFromBuffer, jobService } = createLmsOnboardingRouter({
    express,
    sql,
    env,
    setupService: emailEnabled ? setupService : null,
    skipSetupEmails: !emailEnabled,
    tempPasswordSetup: emailEnabled ? null : { hashPassword },
  });

  const { router: agentRouter } = createOnboardingAgentRouter({ sql, groqApiKey: groqKey, createJobFromBuffer, jobService });
  app.use('/api/agent', requireAuth, requireTenant, agentRouter);

  app.use('/api/onboarding', requireAuth, requireTenant, onboardingRouter, onboardingErrorHandler);
  app.use('/api/student-setup', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' } }),
  }), createStudentSetupRouter({ express, setupService }), onboardingErrorHandler);

  // ---- standalone-only: read the school's students (the LMS had its own Users page) ----
  app.get('/api/directory/students', requireAuth, requireTenant, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admins only.' } });
    const students = await sql.all(`SELECT u.id, u.name, u.email, c.name AS classroom FROM users u
      LEFT JOIN student_classroom_assignment sca ON sca.studentId = u.id
      LEFT JOIN classrooms c ON c.id = sca.classroomId
      WHERE u.role = 'student' AND u.university_id = ? ORDER BY u.id DESC LIMIT 500`, [req.user.universityId]);
    res.json({ students });
  });

  // ---- the module's own original API (parse-only, no database) ----
  app.use('/module', createModuleApp());

  // ---- web client ----
  const dist = path.join(ROOT, 'frontend', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get(/^\/(?!api\/|module\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use('/api', (req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found.' } }));
  return { app, emailMode, llm };
}

async function start() {
  const db = await openEmbeddedDatabase({ dataDir: process.env.SOA_IN_MEMORY === 'true' ? undefined : DATA_DIR });
  if (DEMO_MODE && (await seedDemoSchool(db.sql))) console.log(`[onboarding-agent] demo school created (password for demo accounts: ${DEMO_PASSWORD})`);
  const { app, emailMode, llm } = createApp({ sql: db.sql, secret: jwtSecret() });
  return new Promise((resolve) => {
    const server = app.listen(PORT, () => {
      console.log(`[onboarding-agent] listening on http://localhost:${PORT}`);
      const ai = createLLMProvider(llm);
      console.log(`[onboarding-agent] AI column mapping: ${ai.provider ? `on (${llm.provider})` : `off (${ai.reason})`} - exact-header matching and manual mapping always work`);
      console.log(`[onboarding-agent] setup emails: ${emailMode}`);
      resolve({ server, db });
    });
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('[onboarding-agent] failed to start:', err.message);
    process.exit(1);
  });
}

module.exports = { createApp, start };
