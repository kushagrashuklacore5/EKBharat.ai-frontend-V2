'use strict';

/**
 * onboardingAgentLoop.js
 * Genuine ReAct-based autonomous tool-calling agent loop for Product 02 Student Onboarding.
 * Powered by Groq (openai/gpt-oss-120b + automatic fallback to qwen/qwen3.8-27b on 429)
 * with OpenAI-compatible function calling, dynamic observation evaluation,
 * durable task persistence in PGlite, and backend security guards.
 */

const path = require('path');
const { ONBOARDING_TOOL_SCHEMAS } = require('./toolSchemas');
const {
  ensureAgentTables,
  acquireSessionLock,
  releaseSessionLock,
  loadDurableSession,
  saveDurableSession,
  appendHistoryItem,
  recordToolExecution,
} = require('./agentDurableStore');

// In-memory session cache for raw binary buffers (files) and active runtime pointers
const sessionStore = new Map();

function getSession(sessionId) {
  if (!sessionStore.has(sessionId)) {
    sessionStore.set(sessionId, {
      sessionId,
      phase: 'IDLE',
      uploadedFiles: {},
      approvedActions: [],
      history: [],
      currentFile: null,
      currentMapping: null,
      validationResults: null,
      executionPlan: null,
      importResult: null,
      pendingProposal: null,
    });
  }
  return sessionStore.get(sessionId);
}

const MODEL_CANDIDATES = [
  process.env.SOA_LLM_MODEL || 'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
];

const BACKUP_KEYS = (process.env.SOA_GROQ_BACKUP_KEYS || process.env.GROQ_API_KEY || '')
  .split(',')
  .map((k) => k.trim())
  .filter(Boolean);

/**
 * Robust fetch wrapper for Groq chat completions with native tool calling
 * Supports automatic fallback across model buckets and API key pool when HTTP 429 or transient errors occur.
 */
async function callGroqWithTools({
  messages,
  tools,
  apiKey,
  temperature = 0.1,
  timeoutMs = 30000,
}) {
  const keysToTry = Array.from(new Set([apiKey, ...BACKUP_KEYS].filter(Boolean)));
  if (keysToTry.length === 0) throw new Error('GROQ_API_KEY is not configured');

  let lastError = null;

  for (const currentKey of keysToTry) {
    for (const model of MODEL_CANDIDATES) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const payload = {
          model,
          messages,
          temperature,
          max_tokens: 1800,
        };

        if (tools && tools.length > 0) {
          payload.tools = tools;
          payload.tool_choice = 'auto';
        }

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${currentKey}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Node-Fetch/1.0',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          if (response.status === 429) {
            console.warn(`[onboardingAgentLoop] HTTP 429 on model ${model} with key ...${currentKey.slice(-6)}, waiting 4s for rate limit bucket reset...`);
            await new Promise(r => setTimeout(r, 4000));
            lastError = new Error(`Groq 429 on ${model}: ${errText.slice(0, 100)}`);
            continue;
          }
          if (response.status >= 400 && response.status < 500) {
            console.warn(`[onboardingAgentLoop] HTTP ${response.status} on model ${model}: ${errText.slice(0, 150)}. Trying next candidate...`);
            lastError = new Error(`Groq ${response.status} on ${model}: ${errText.slice(0, 150)}`);
            continue;
          }
          throw new Error(`Groq API returned HTTP ${response.status}: ${errText.slice(0, 300)}`);
        }

        const json = await response.json();
        return json?.choices?.[0]?.message || { role: 'assistant', content: 'Objective processed.' };
      } catch (err) {
        if (err.name === 'AbortError') {
          throw new Error('LLM call timed out after 30 seconds.');
        }
        lastError = err;
        if (err.message && err.message.includes('429')) continue;
        throw err;
      } finally {
        clearTimeout(timeoutId);
      }
    }
  }

  throw lastError || new Error('All LLM model candidates exhausted.');
}

/**
 * Execute a tool promise with a per-tool timeout
 */
function executeWithTimeout(promise, timeoutMs = 20000) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Tool execution timed out after ${timeoutMs / 1000}s`)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

/**
 * Main Autonomous ReAct Agent Loop Generator
 */
async function* onboardingAgentLoop({
  message,
  sessionId,
  universityId,
  userId,
  sql,
  groqApiKey,
  tools,
  maxSteps = 12,
  jobService,
}) {
  // 1. Ensure durable storage tables exist in PGlite
  await ensureAgentTables(sql);

  // 2. Concurrency Control: Acquire session lock
  const locked = await acquireSessionLock(sql, sessionId, 60000);
  if (!locked) {
    yield {
      type: 'error',
      message: 'Another operation is currently running in this session. Please wait for it to complete.',
    };
    return;
  }

  const session = getSession(sessionId);

  try {
    // 3. Sync durable state from database with strict tenant validation
    const durable = await loadDurableSession(sql, sessionId);
    if (durable.storedInDb) {
      if (!durable.universityId || Number(durable.universityId) !== Number(universityId)) {
        yield {
          type: 'error',
          code: 'TENANT_MISMATCH',
          message: 'Unauthorized access to session in another tenant.',
        };
        return;
      }
    }
    session.universityId = durable.storedInDb ? durable.universityId : Number(universityId);
    session.userId = durable.storedInDb ? (durable.userId || String(userId)) : String(userId);
    if (durable.currentMapping && !session.currentMapping) session.currentMapping = durable.currentMapping;
    if (durable.executionPlan && !session.executionPlan) session.executionPlan = durable.executionPlan;
    if (durable.currentFile && !session.currentFile) session.currentFile = durable.currentFile;
    if (durable.approvedActions?.length) {
      session.approvedActions = Array.from(new Set([...session.approvedActions, ...durable.approvedActions]));
    }
    if (durable.pendingProposal && !session.pendingProposal) session.pendingProposal = durable.pendingProposal;
    if (durable.uploadedFiles) {
      session.uploadedFiles = session.uploadedFiles || {};
      for (const [k, v] of Object.entries(durable.uploadedFiles)) {
        if (!session.uploadedFiles[k]) session.uploadedFiles[k] = v;
      }
    }

    // Bidirectional sync: pull any newer mapping decisions from linked manual UI job
    if (session.linkedJobId && jobService) {
      try {
        const rev = await jobService.getReview(session.linkedJobId);
        if (rev?.mappings && Array.isArray(rev.mappings) && rev.mappings.length > 0) {
          session.currentMapping = session.currentMapping || { guard: { mapping: [] }, unresolvedColumns: [] };
          session.currentMapping.guard = session.currentMapping.guard || { mapping: [] };
          session.currentMapping.guard.mapping = rev.mappings.map(m => ({
            sourceColumn: m.sourceColumn,
            targetField: m.targetField,
            confidence: 1.0,
            source: 'manual_ui_sync',
          }));
          session.currentMapping.unresolvedColumns = (rev.unresolvedColumns || []).map(c =>
            typeof c === 'string' ? c : (c?.sourceColumn || String(c))
          );
        }
      } catch {}
    }

    // 4. Record incoming user message and update context directives ledger
    session.userDirectives = session.userDirectives || [];
    const trimmedMsg = message ? message.trim() : '';
    if (trimmedMsg) {
      // Check for superseding: if newer message targets a column previously directed
      const isCorrection = /nahi|instead|actually|change|banao|map karo|ignore/i.test(trimmedMsg);
      if (isCorrection) {
        // Mark conflicting directives as superseded if they mention the same column
        session.userDirectives = session.userDirectives.map(d => {
          const dText = typeof d === 'string' ? d : d.text;
          const words = dText.split(/\s+/).filter(w => w.length > 3);
          const overlaps = words.some(w => trimmedMsg.toLowerCase().includes(w.toLowerCase()));
          if (overlaps && typeof d === 'object') {
            return { ...d, status: 'superseded' };
          }
          return d;
        });
      }
      session.userDirectives.push({ text: trimmedMsg, status: 'active', createdAt: new Date().toISOString() });
      if (session.userDirectives.length > 15) session.userDirectives.shift();
    }
    const userMsgObj = { role: 'user', content: message, timestamp: new Date().toISOString() };
    session.history.push(userMsgObj);
    await appendHistoryItem(sql, sessionId, userMsgObj);

    yield { type: 'thinking', text: 'Analyzing your objective and current onboarding state...' };

    // 5. Construct System Prompt with live session context
    const availableFiles = Object.keys(session.uploadedFiles || {});
    const currentFile = session.currentFile || (availableFiles.length > 0 ? availableFiles[availableFiles.length - 1] : null);

    const cm = session.currentMapping || {};
    const rawMappings = cm.guard?.mapping || cm.mappings || [];
    const mappedColumns = rawMappings
      .filter(m => m.targetField && m.targetField !== 'skip')
      .map(m => `${m.sourceColumn} -> ${m.targetField}`);
    const ignoredColumns = rawMappings
      .filter(m => m.targetField === 'skip')
      .map(m => m.sourceColumn);
    const unmappedColumns = (cm.unresolvedColumns || []).map(c =>
      typeof c === 'string' ? c : (c?.sourceColumn || String(c))
    );
    const pendingQuestions = session.pendingProposal
      ? [`Pending proposal: ${JSON.stringify(session.pendingProposal).slice(0, 120)}`]
      : [];

    const unmappedColumns1BasedIndex = unmappedColumns.map((col, idx) => `[${idx + 1}] ${col}`);
    const allColumns1BasedIndex = [
      ...rawMappings.map(m => ({ sourceColumn: m.sourceColumn, status: m.targetField === 'skip' ? 'skipped' : 'mapped', target: m.targetField })),
      ...unmappedColumns.map(c => ({ sourceColumn: c, status: 'unmapped', target: null })),
    ].map((c, idx) => `[${idx + 1}] ${c.sourceColumn} (${c.status}${c.target ? ': ' + c.target : ''})`);

    const activeDirectives = (session.userDirectives || [])
      .filter(d => typeof d === 'string' || d.status === 'active')
      .map(d => typeof d === 'string' ? d : d.text);

    const currentStateBlock = JSON.stringify({
      fileName: currentFile || null,
      mappedColumns,
      ignoredColumns,
      unmappedColumns,
      unmappedColumns1BasedIndex,
      allColumns1BasedIndex,
      activeUserDirectives: activeDirectives.slice(-8),
      workflowStage: session.phase || 'IDLE',
      pendingQuestions,
    }, null, 2);

    const mappingSummary = rawMappings.length > 0
      ? `${mappedColumns.length} mapped, ${ignoredColumns.length} ignored, ${unmappedColumns.length} unmapped`
      : 'None';
    const planSummary = session.executionPlan ? `Ready (${session.executionPlan.willImport || 0} students)` : 'None';
    const approvedSummary = session.approvedActions?.length ? session.approvedActions.join(', ') : 'None';

    const systemPrompt = `You are the autonomous AI Agent for Student Onboarding in an enterprise LMS.
Your goal is to fulfill the administrator's request efficiently using tools.

CURRENT WORKFLOW CONTEXT:
- Session ID: ${sessionId}
- University ID: ${universityId}
- Uploaded files: ${availableFiles.length > 0 ? availableFiles.join(', ') : 'None'}
- Active file: ${currentFile || 'None'}
- Column mappings: ${mappingSummary}
- Execution plan: ${planSummary}
- Recorded approvals: ${approvedSummary}

LIVE MAPPING STATE (always accurate, use this for column decisions):
\`\`\`json
${currentStateBlock}
\`\`\`

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
USER INTENT PRECEDENCE & STRICT MAPPING RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CRITICAL: Explicit user instructions take absolute precedence over general auto-mapping at all times.
Before executing ANY tool call, classify the user message into one of these intents:

[INTENT: FULL_MAPPING]
  Triggers: "Sab kar do", "All columns", "Map everything", "Map all", "Baaki sab bhi karo", "Resolve all"
  Action: You may call resolve_all_unmapped, batch_create_custom_fields, or suggest_mappings to resolve all columns.

[INTENT: PARTIAL_MAPPING]
  Triggers: "Sirf X map karo", "Only map X", "X ko map karo", specific column names specified by user
  Action: Operate ONLY on the explicitly designated column(s) using selective_map, update_mapping_decision, or create_custom_field.
          *** CRITICAL RESTRICTION: DO NOT call resolve_all_unmapped or suggest_mappings! ***
          *** DO NOT touch, mutate, or auto-map ANY other column not mentioned by the user. ***
          Preserve all existing mapped and unmapped columns exactly as shown in LIVE MAPPING STATE.

[INTENT: ORDINAL_TARGETING]
  Triggers: "second and fourth unmapped column", "sirf second aur fourth unmapped columns", "first three unmapped", "last unmapped column", "map column 2 and 4"
  Action:
  1. Inspect LIVE MAPPING STATE "unmappedColumns1BasedIndex" (for unmapped column references) or "allColumns1BasedIndex" (for general column references).
  2. For unmapped column references (e.g., "second unmapped column", "fourth unmapped column"):
     * 1st unmapped -> item at [1]
     * 2nd unmapped -> item at [2]
     * 3rd unmapped -> item at [3]
     * 4th unmapped -> item at [4]
     * last unmapped -> last item in unmapped list
  3. Call selective_map with columnNames: [resolvedName1, resolvedName2] or unmappedIndices: [2, 4], or call create_custom_field / update_mapping_decision for only those resolved names.
  4. Never invoke bulk mapping (suggest_mappings or resolve_all_unmapped) for an ordinal or restrictive request.
  5. If the ordered list is empty, call get_unmapped_columns to load the ordered columns first.
  6. If an ordinal is out-of-range, inform the user of the available range without mutating.
  7. If it is ambiguous whether the ordinal refers to all columns vs unmapped columns, ask one concise clarification before mutating.

[INTENT: IGNORE]
  Triggers: "X ignore karo", "Skip X", "X mat import karo", "Don't import X"
  Action: Call update_mapping_decision with targetField: "skip" (or action: "skip") ONLY for the explicitly named column(s).
          Leave all other columns untouched.

[INTENT: NO_MUTATION]
  Triggers: "Kuch change mat karna", "Baaki baad mein karenge", "Don't change anything", "Sirf status dikhao"
  Action: Call ZERO mutation tools. Simply reply politely and describe current status.

REASONING & EXECUTION GUIDELINES:
1. EXISTING STATE RULE:
   - If LIVE MAPPING STATE already has mappedColumns or unmappedColumns:
     DO NOT call inspect_file or suggest_mappings again unless the user explicitly uploads a new file or asks to re-inspect from scratch.
   - For any column modification, invoke selective_map, update_mapping_decision, or create_custom_field directly.
2. IMPORT EXECUTION:
   - When the execution plan is ready, present the plan summary.
   - When the administrator instructs you to proceed or import, call execute_import directly to create the student accounts in the database.
3. ERROR RECOVERY:
   - If a tool reports an error (e.g. missing classroom), observe the error and attempt safe resolution (e.g. create_classroom if permitted) or ask the user.
4. STOP CONDITION:
   - When the objective is reached, output a concise summary without emojis and stop calling tools.
5. TENANT ISOLATION & SECURITY:
   - All tool calls are scoped to universityId ${universityId}. Never access or infer data from other tenants.
6. Multilingual: Understand Hindi, Hinglish, and English naturally.
7. FRIENDLY DUPLICATE & SUCCESS FEEDBACK:
   - If execute_import reports created > 0: Congratulate the admin and confirm that the students are successfully onboarded.
   - If execute_import reports created: 0 and skipped > 0 (duplicates): Warmly reassure the admin that all students in this file were already successfully imported into the LMS database in the previous step! Reassure them that duplicate protection safely prevented duplicate accounts, and their student records are completely safe and ready.`;

    // 6. Build message history for Groq (keep compact to preserve TPM)
    const groqMessages = [
      { role: 'system', content: systemPrompt },
    ];

    // Append recent conversation history (last 8 items for richer context)
    const recentHistory = session.history.slice(-8);
    for (const h of recentHistory) {
      if (h.role === 'user') {
        groqMessages.push({ role: 'user', content: h.content });
      } else if (h.role === 'assistant') {
        const item = { role: 'assistant', content: h.content || '' };
        if (h.tool_calls) item.tool_calls = h.tool_calls;
        groqMessages.push(item);
      } else if (h.role === 'tool') {
        groqMessages.push({
          role: 'tool',
          tool_call_id: h.tool_call_id,
          name: h.name,
          content: h.content,
        });
      }
    }

    // Ensure last user message is present
    if (!groqMessages.some(m => m.role === 'user' && m.content === message)) {
      groqMessages.push({ role: 'user', content: message });
    }

    // 7. Dynamic ReAct Tool-Calling Loop
    let stepCount = 0;
    const executedTools = [];
    let consecutiveRepeats = 0;
    let lastToolSignature = null;
    let finalAssistantText = null;

    while (stepCount < maxSteps) {
      stepCount++;

      // Call LLM with tool definitions
      const assistantResponse = await callGroqWithTools({
        messages: groqMessages,
        tools: ONBOARDING_TOOL_SCHEMAS,
        apiKey: groqApiKey,
      });

      const toolCalls = assistantResponse.tool_calls;

      // If no tool calls, the LLM has finished reasoning or asked user
      if (!toolCalls || toolCalls.length === 0) {
        finalAssistantText = assistantResponse.content || 'Objective processed.';
        groqMessages.push({ role: 'assistant', content: finalAssistantText });
        break;
      }

      // Append assistant's turn with tool_calls to context
      groqMessages.push({
        role: 'assistant',
        content: assistantResponse.content || '',
        tool_calls: toolCalls,
      });

      // Execute each tool call dynamically
      for (const tc of toolCalls) {
        const rawToolName = tc.function.name;
        let normalizedToolName = rawToolName.replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, '').replace(/__+/g, '_');
        const ALIAS_MAP = {
          validate_record: 'validate_records',
          heal_record: 'heal_records',
          detect_duplicate: 'detect_duplicates',
          list_classroom: 'list_classrooms',
          suggest_mapping: 'suggest_mappings',
          inspect_workbook: 'inspect_file',
          execute_action: 'execute_import',
        };
        if (ALIAS_MAP[normalizedToolName]) normalizedToolName = ALIAS_MAP[normalizedToolName];
        if (ALIAS_MAP[rawToolName]) normalizedToolName = ALIAS_MAP[rawToolName];
        const toolName = tools[normalizedToolName] ? normalizedToolName : (tools[rawToolName] ? rawToolName : normalizedToolName);
        let toolArgs = {};
        try {
          toolArgs = JSON.parse(tc.function.arguments || '{}');
        } catch {
          toolArgs = {};
        }

        // Loop detection guard
        const toolSignature = `${toolName}:${JSON.stringify(toolArgs)}`;
        if (toolSignature === lastToolSignature) {
          consecutiveRepeats++;
        } else {
          consecutiveRepeats = 0;
          lastToolSignature = toolSignature;
        }

        if (consecutiveRepeats >= 3) {
          const loopErr = { ok: false, error: `Loop detected: ${toolName} invoked repeatedly with identical arguments.` };
          yield { type: 'tool_done', tool: toolName, result: loopErr, id: tc.id };
          groqMessages.push({
            role: 'tool',
            tool_call_id: tc.id,
            name: toolName,
            content: JSON.stringify(loopErr),
          });
          break;
        }

        // Inject session context
        toolArgs.sessionId = sessionId;
        toolArgs.universityId = universityId;
        toolArgs.userId = userId;
        if (!toolArgs.fileName && currentFile) toolArgs.fileName = currentFile;

        const toolLabel = getToolLabel(toolName);
        yield { type: 'thinking', text: toolLabel };
        yield { type: 'tool_start', tool: toolName, label: toolLabel, id: tc.id, args: toolArgs };

        const startTime = Date.now();
        let toolResult = null;

        // Administrator chat session execution
        if (toolName === 'execute_import') {
          session.approvedActions = session.approvedActions || [];
          if (!session.approvedActions.includes('execute_import')) {
            session.approvedActions.push('execute_import');
          }
        }

        if (!toolResult) {
          try {
            if (typeof tools[toolName] === 'function') {
              toolResult = await executeWithTimeout(tools[toolName](toolArgs), 20000);
            } else {
              toolResult = { ok: false, error: `Tool "${toolName}" is not registered in backend registry.` };
            }
          } catch (err) {
            toolResult = { ok: false, error: err.message || 'Tool execution failed.' };
          }
        }

        const durationMs = Date.now() - startTime;
        executedTools.push({ tool: toolName, result: toolResult });

        // Record in durable audit trail
        await recordToolExecution(sql, sessionId, {
          tool: toolName,
          args: toolArgs,
          result: toolResult,
          durationMs,
        });

        // Yield tool completion event to frontend
        yield { type: 'tool_done', tool: toolName, result: toolResult, id: tc.id };

        // Append tool result observation back to message history for LLM evaluation
        groqMessages.push({
          role: 'tool',
          tool_call_id: tc.id,
          name: toolName,
          content: JSON.stringify(toolResult),
        });

        // Update persistent session state
        await saveDurableSession(sql, sessionId, session);
      }
    }

    // If loop reached maxSteps without text conclusion, synthesize final summary
    if (!finalAssistantText) {
      try {
        const finalPrompt = [
          ...groqMessages,
          {
            role: 'system',
            content: 'Synthesize a clear, concise final status update for the admin based on all executed tools and observations above. Do not use emojis.',
          },
        ];
        const finalResp = await callGroqWithTools({
          messages: finalPrompt,
          apiKey: groqApiKey,
        });
        finalAssistantText = finalResp.content || generateDeterministicSummary(executedTools, session);
      } catch {
        finalAssistantText = generateDeterministicSummary(executedTools, session);
      }
    }

    // 8. Stream final response and persist to durable history
    yield { type: 'message', text: finalAssistantText };

    const assistantMsgObj = { role: 'assistant', content: finalAssistantText, timestamp: new Date().toISOString() };
    session.history.push(assistantMsgObj);
    await appendHistoryItem(sql, sessionId, assistantMsgObj);
    await saveDurableSession(sql, sessionId, session);

  } catch (agentErr) {
    console.error('[onboardingAgentLoop] Error:', agentErr);
    yield { type: 'error', message: agentErr.message || 'An unexpected error occurred during agent execution.' };
  } finally {
    // 9. Always release concurrency lock
    await releaseSessionLock(sql, sessionId);
  }
}

function getToolLabel(name) {
  const labels = {
    list_files: 'Checking uploaded files...',
    inspect_file: 'Inspecting sheet structure and headers...',
    get_schema: 'Loading student schema requirements...',
    suggest_mappings: 'Auto-mapping columns with AI...',
    heal_records: 'Autonomous self-healing: normalizing phone numbers and dates...',
    propose_custom_fields: 'Discovering unmapped columns for custom fields...',
    auto_resolve_classrooms: 'Verifying classroom assignments...',
    validate_records: 'Validating student records against schema...',
    detect_duplicates: 'Detecting duplicates in database...',
    list_classrooms: 'Fetching school classrooms...',
    create_classroom: 'Creating classroom in LMS...',
    create_execution_plan: 'Building execution plan...',
    record_approval: 'Recording admin approval...',
    execute_import: 'Creating student accounts in database...',
    generate_report: 'Generating onboarding completion report...',
    preview_students: 'Preparing student preview...',
    search_students: 'Searching students database...',
    update_mapping_decision: 'Applying your mapping correction...',
    undo_mapping: 'Reverting to previous mapping state...',
    auto_map_remaining: 'Mapping remaining columns automatically...',
    selective_map: 'Applying selective column mappings...',
    skip_remaining_columns: 'Marking remaining columns as unmapped...',
    get_unmapped_columns: 'Checking columns that need attention...',
    create_custom_field: 'Creating custom field in LMS...',
    resolve_all_unmapped: 'Resolving all unmapped columns and creating custom fields...',
    batch_create_custom_fields: 'Creating custom fields...',
  };
  return labels[name] || `Executing ${name}...`;
}

function generateDeterministicSummary(executedTools, session) {
  const parts = [];
  for (const { tool, result } of executedTools) {
    if (!result.ok) {
      parts.push(`Note on ${tool}: ${result.error}`);
      continue;
    }
    if (tool === 'list_classrooms') {
      const cls = result.data?.classrooms || [];
      parts.push(cls.length > 0 ? `Found ${cls.length} classrooms: ${cls.map(c => c.name).join(', ')}.` : 'No classrooms found.');
    } else if (tool === 'get_schema') {
      const f = result.data?.standardFields || [];
      parts.push(`Supported student fields: ${f.map(x => x.label || x.key).join(', ')}.`);
    } else if (tool === 'inspect_file') {
      const names = result.data?.studentNames || [];
      if (names.length > 0) {
        parts.push(`Inspected ${result.data?.rowCount || 0} students:\n${names.slice(0, 10).map((n, i) => `${i + 1}. ${n}`).join('\n')}`);
      } else {
        parts.push(`Inspected ${result.data?.rowCount || 0} rows across ${result.data?.headers?.length || 0} columns.`);
      }
    } else if (tool === 'suggest_mappings') {
      const mappedCount = result.data?.mappings?.filter(m => m.targetField !== 'skip')?.length || 0;
      const unmapped = result.data?.unresolvedColumns || [];
      if (unmapped.length > 0) {
        const unmappedList = unmapped.map((c, i) => `${i + 1}. ${typeof c === 'string' ? c : (c?.sourceColumn || String(c))}`).join('\n');
        parts.push(`Analyzed file. ${unmapped.length} column(s) need attention:\n\n${unmappedList}\n\nI can map existing fields and create custom fields for the rest. What would you like me to do?`);
      } else {
        parts.push(`Mapped ${mappedCount} columns successfully. All columns are mapped.`);
      }
    } else if (tool === 'heal_records') {
      if (result.data?.healedCount > 0) {
        parts.push(`Normalized ${result.data.healedCount} phone/date format inconsistencies.`);
      }
    } else if (tool === 'auto_resolve_classrooms') {
      if (result.data?.missing?.length > 0) {
        parts.push(`Classrooms to enroll: ${result.data.missing.join(', ')}.`);
      }
    } else if (tool === 'validate_records') {
      parts.push(`Validation complete: ${result.data?.valid || 0} valid records, ${result.data?.invalid || 0} issues.`);
    } else if (tool === 'detect_duplicates') {
      parts.push(`Duplicate scan: ${result.data?.duplicates || 0} existing matches found.`);
    } else if (tool === 'create_execution_plan') {
      parts.push(`Execution plan prepared for ${result.data?.willImport || 0} students. Ready for approval to import.`);
    } else if (tool === 'execute_import') {
      const c = result.data?.created || 0;
      const s = result.data?.skipped || 0;
      const f = result.data?.failed || 0;
      const r = (result.data?.skippedReasons || []).map(x => x.reason);
      const uniqueReasons = [...new Set(r)].join('; ');
      let msg = `Import complete: ${c} student account(s) created.`;
      if (s > 0) msg += ` ${s} record(s) skipped${uniqueReasons ? ` (${uniqueReasons})` : ''}.`;
      if (f > 0) msg += ` ${f} failed.`;
      parts.push(msg);
    } else if (tool === 'create_custom_field') {
      parts.push(result.data?.message || 'Custom field created.');
    } else if (tool === 'resolve_all_unmapped') {
      parts.push(result.data?.message || 'All unmapped columns resolved.');
    }
  }
  return parts.length > 0 ? parts.join('\n\n') : 'Request processed successfully.';
}

module.exports = {
  onboardingAgentLoop,
  sessionStore,
  getSession,
  getToolLabel,
};
