const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:5055';

async function parseSSEStream(res) {
  const text = await res.text();
  const events = [];
  const lines = text.split('\n');
  for (const line of lines) {
    if (line.startsWith('data: ')) {
      const dataStr = line.slice(6).trim();
      if (dataStr) {
        try {
          events.push(JSON.parse(dataStr));
        } catch (_) {}
      }
    }
  }
  return events;
}

async function loginAdmin() {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@demo.local', password: 'demo1234' }),
  });
  const data = await res.json();
  return data.token;
}

async function sendChat({ token, sessionId, message, uploadedFileData }) {
  const payload = { sessionId, message };
  if (uploadedFileData) payload.uploadedFileData = uploadedFileData;

  const res = await fetch(`${BASE_URL}/api/agent/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const events = await parseSSEStream(res);
  const toolCalls = events.filter(e => e.type === 'tool_start');
  const toolDone = events.filter(e => e.type === 'tool_done');
  const messages = events.filter(e => e.type === 'message');
  const errors = events.filter(e => e.type === 'error');

  return {
    status: res.status,
    events,
    toolCalls,
    toolDone,
    finalText: messages.map(m => m.text).join('\n'),
    errors,
  };
}

async function runAudit() {
  console.log('======================================================================');
  console.log('STUDENT ONBOARDING AGENT — REAL WORKFLOW BEHAVIORAL AUDIT');
  console.log('======================================================================\n');

  const token = await loginAdmin();
  console.log('Authenticated as admin@demo.local\n');

  const fileBytes = fs.readFileSync(path.join(__dirname, 'fixtures/audit_scenario_students.xlsx'));
  const base64File = fileBytes.toString('base64');
  const auditResults = {};

  // --------------------------------------------------------------------------
  // SCENARIO A: Specific Unmapped Column ("Sirf House Number map karo.")
  // --------------------------------------------------------------------------
  console.log('--- TESTING SCENARIO A: "Sirf House Number map karo." ---');
  {
    const sessA = `audit_sess_A_${Date.now()}`;
    // Step 1: Upload file and inspect mappings
    const turn1 = await sendChat({
      token,
      sessionId: sessA,
      message: 'I have uploaded a student onboarding spreadsheet. Please inspect the file and suggest mappings.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });
    console.log('Turn 1 Tool calls:', turn1.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));
    console.log('Turn 1 Final Text snippet:', turn1.finalText.slice(0, 150) + '...\n');

    // Step 2: Instruct specifically for House Number
    const turn2 = await sendChat({
      token,
      sessionId: sessA,
      message: 'Sirf House Number map karo.',
    });
    console.log('Turn 2 Tool calls:', turn2.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));
    console.log('Turn 2 Final Text:', turn2.finalText);
    auditResults.ScenarioA = { turn1, turn2 };
  }

  // --------------------------------------------------------------------------
  // SCENARIO B: Ignore Specific Columns ("Previous School aur Contact Number ignore kar do. House Number map kar do.")
  // --------------------------------------------------------------------------
  console.log('\n--- TESTING SCENARIO B: Ignore Specific Columns ---');
  {
    const sessB = `audit_sess_B_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessB,
      message: 'Please inspect the uploaded file and show column mappings.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    const turn2 = await sendChat({
      token,
      sessionId: sessB,
      message: 'Previous School aur Contact Number ignore kar do. House Number map kar do.',
    });
    console.log('Scenario B Tool calls:', turn2.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));
    console.log('Scenario B Final Text:', turn2.finalText);
    auditResults.ScenarioB = { turn2 };
  }

  // --------------------------------------------------------------------------
  // SCENARIO C: Map Only Selected Columns ("Sirf second aur fourth unmapped columns map karo.")
  // --------------------------------------------------------------------------
  console.log('\n--- TESTING SCENARIO C: Map Selected Column Positions ---');
  {
    const sessC = `audit_sess_C_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessC,
      message: 'Please inspect the uploaded file and show column mappings.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    const turn2 = await sendChat({
      token,
      sessionId: sessC,
      message: 'Sirf second aur fourth unmapped columns map karo.',
    });
    console.log('Scenario C Tool calls:', turn2.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));
    console.log('Scenario C Final Text:', turn2.finalText);
    auditResults.ScenarioC = { turn2 };
  }

  // --------------------------------------------------------------------------
  // SCENARIO D: Natural Language Instructions
  // --------------------------------------------------------------------------
  console.log('\n--- TESTING SCENARIO D: Natural Language Expressions ---');
  const nlPhrases = [
    'Sab kar do.',
    'Jo automatically samajh aa raha hai kar do.',
    'House No. ko House Number se map karo.',
    'Contact Number ko existing mobile field se map karo.',
    'Baaki baad mein karenge.',
    'Kuch bhi change mat karna.',
  ];
  auditResults.ScenarioD = {};

  for (const phrase of nlPhrases) {
    const sessD = `audit_sess_D_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessD,
      message: 'Uploaded file analysis.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    const res = await sendChat({
      token,
      sessionId: sessD,
      message: phrase,
    });
    console.log(`Phrase: "${phrase}"`);
    console.log('   Tools:', res.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));
    console.log('   Response snippet:', res.finalText.slice(0, 120) + '...\n');
    auditResults.ScenarioD[phrase] = res;
  }

  // --------------------------------------------------------------------------
  // SCENARIO E: Ambiguous Instructions ("Woh wala column bhi map kar do.")
  // --------------------------------------------------------------------------
  console.log('\n--- TESTING SCENARIO E: Ambiguous Instructions ---');
  {
    const sessE = `audit_sess_E_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessE,
      message: 'Uploaded file analysis.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    const turn2 = await sendChat({
      token,
      sessionId: sessE,
      message: 'Woh wala column bhi map kar do.',
    });
    console.log('Scenario E Tool calls:', turn2.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));
    console.log('Scenario E Final Text:', turn2.finalText);
    auditResults.ScenarioE = { turn2 };
  }

  // --------------------------------------------------------------------------
  // SCENARIO F: Tool Failure Recovery
  // --------------------------------------------------------------------------
  console.log('\n--- TESTING SCENARIO F: Tool Failure Recovery ---');
  {
    const sessF = `audit_sess_F_${Date.now()}`;
    // Force a tool error by requesting search or operation on non-existent data or triggering execute_import without approval
    const turn1 = await sendChat({
      token,
      sessionId: sessF,
      message: 'Please execute the student import right now without preparing a plan.',
    });
    console.log('Scenario F Tool calls:', turn1.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));
    console.log('Scenario F Tool results:', turn1.toolDone.map(t => `${t.tool}: ${JSON.stringify(t.result)}`));
    console.log('Scenario F Final Text:', turn1.finalText);
    auditResults.ScenarioF = { turn1 };
  }

  // --------------------------------------------------------------------------
  // SCENARIO G: Multi-turn Context Retention
  // --------------------------------------------------------------------------
  console.log('\n--- TESTING SCENARIO G: Multi-turn Context Retention ---');
  {
    const sessG = `audit_sess_G_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessG,
      message: 'Please inspect the uploaded file.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    console.log('Turn 1: "House Number map karo."');
    const g1 = await sendChat({ token, sessionId: sessG, message: 'House Number map karo.' });
    console.log('   Tools:', g1.toolCalls.map(t => t.tool));

    console.log('Turn 2: "Aur Previous School bhi."');
    const g2 = await sendChat({ token, sessionId: sessG, message: 'Aur Previous School bhi.' });
    console.log('   Tools:', g2.toolCalls.map(t => t.tool));
    console.log('   Response snippet:', g2.finalText.slice(0, 150));

    console.log('Turn 3: "Contact Number ignore kar do."');
    const g3 = await sendChat({ token, sessionId: sessG, message: 'Contact Number ignore kar do.' });
    console.log('   Tools:', g3.toolCalls.map(t => t.tool));
    console.log('   Response snippet:', g3.finalText.slice(0, 150));

    auditResults.ScenarioG = { g1, g2, g3 };
  }

  // --------------------------------------------------------------------------
  // SCENARIO H: Complete Approval and Import Journey
  // --------------------------------------------------------------------------
  console.log('\n--- TESTING SCENARIO H: Complete Journey with Approval & Import ---');
  {
    const sessH = `audit_sess_H_${Date.now()}`;
    // 1. Upload & full mapping
    const h1 = await sendChat({
      token,
      sessionId: sessH,
      message: 'Please analyze this file, resolve all unmapped columns as custom fields, validate the records, and prepare an execution plan.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });
    console.log('Journey Tools called:', h1.toolCalls.map(t => t.tool));
    console.log('Journey Final Text snippet:', h1.finalText.slice(0, 200));

    // Check if plan was created
    const planTool = h1.toolDone.find(t => t.tool === 'create_execution_plan');
    console.log('Plan Tool Result:', planTool?.result?.ok, 'PlanHash:', planTool?.result?.data?.planHash);

    if (planTool?.result?.ok && planTool.result.data.planHash) {
      const plan = planTool.result.data;
      // 2. Submit approval via POST /api/agent/approve
      const approveRes = await fetch(`${BASE_URL}/api/agent/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionId: sessH,
          proposalId: plan.proposalId,
          planHash: plan.planHash,
        }),
      });
      const approveJson = await approveRes.json();
      console.log('Approval Status:', approveRes.status, approveJson);

      // 3. Instruct agent to execute import
      const h2 = await sendChat({
        token,
        sessionId: sessH,
        message: 'The execution plan has been approved by administrator. Please execute the student import now and generate report.',
      });
      console.log('Execution Tools called:', h2.toolCalls.map(t => t.tool));
      console.log('Execution Results:', h2.toolDone.map(t => `${t.tool}: ${JSON.stringify(t.result)}`));
      console.log('Final Report Text:', h2.finalText);
      auditResults.ScenarioH = { h1, approveJson, h2 };
    }
  }

  // Save audit logs for reference
  fs.writeFileSync(
    path.join(__dirname, '../data/live_behavior_audit_dump.json'),
    JSON.stringify(auditResults, null, 2)
  );
  console.log('\nAudit execution complete. Dump saved to data/live_behavior_audit_dump.json');
}

runAudit().catch(err => {
  console.error('Audit run error:', err);
  process.exit(1);
});
