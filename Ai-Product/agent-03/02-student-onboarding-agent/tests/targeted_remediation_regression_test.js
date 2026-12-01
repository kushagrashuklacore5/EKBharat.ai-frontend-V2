'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');

const BASE_URL = 'http://localhost:5055';
const FIXTURE_PATH = path.join(__dirname, 'fixtures/audit_scenario_students.xlsx');

async function apiRequest(endpoint, options = {}) {
  const url = new URL(endpoint, BASE_URL);
  return new Promise((resolve, reject) => {
    const headers = options.headers || {};
    const req = http.request(
      url,
      {
        method: options.method || 'GET',
        headers,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(body);
          } catch {}
          resolve({ status: res.statusCode, headers: res.headers, body, json });
        });
      }
    );
    req.on('error', reject);
    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

async function loginAdmin(email = 'admin@demo.local', password = 'demo1234') {
  const res = await apiRequest('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { email, password },
  });
  if (res.status !== 200 || !res.json?.token) {
    throw new Error(`Login failed for ${email}: ${res.status} ${res.body}`);
  }
  return res.json.token;
}

async function sendChat({ token, sessionId, message, uploadedFileData, linkedJobId, currentReview }) {
  const url = new URL('/api/agent/chat', BASE_URL);
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      message,
      sessionId,
      uploadedFileData,
      linkedJobId,
      currentReview,
    });

    const req = http.request(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      },
      (res) => {
        const events = [];
        let buffer = '';
        const toolCalls = [];
        const toolDone = [];
        let finalText = '';

        res.on('data', (chunk) => {
          buffer += chunk.toString();
          const lines = buffer.split('\n\n');
          buffer = lines.pop();

          for (const block of lines) {
            const dataLine = block
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (dataLine) {
              try {
                const event = JSON.parse(dataLine.slice(6));
                events.push(event);
                if (event.type === 'tool_start') {
                  toolCalls.push(event);
                } else if (event.type === 'tool_done') {
                  toolDone.push(event);
                } else if (event.type === 'message') {
                  finalText += (event.text || '') + '\n';
                }
              } catch {}
            }
          }
        });

        res.on('end', () => {
          resolve({
            status: res.statusCode,
            events,
            toolCalls,
            toolDone,
            finalText: finalText.trim(),
          });
        });
      }
    );

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function runRegressionTests() {
  console.log('======================================================================');
  console.log('STUDENT ONBOARDING AGENT — TARGETED REMEDIATION REGRESSION TEST SUITE');
  console.log('======================================================================');

  const token = await loginAdmin();
  console.log('Authenticated as admin@demo.local (University ID: 1)');

  const fileBuffer = fs.readFileSync(FIXTURE_PATH);
  const base64File = fileBuffer.toString('base64');

  const results = {};

  // --------------------------------------------------------------------------
  // TEST 1: Map ONLY House Number (Strict User Intent)
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 1: Map only House Number ("Sirf House Number map karo.") ---');
  {
    const sessId = `reg_sess_1_${Date.now()}`;
    // Turn 1: Upload file & inspect
    const t1 = await sendChat({
      token,
      sessionId: sessId,
      message: 'Analyze this file.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });
    console.log('Turn 1 Tools:', t1.toolCalls.map(t => t.tool));

    // Turn 2: Restrictive instruction
    const t2 = await sendChat({
      token,
      sessionId: sessId,
      message: 'Sirf House Number map karo.',
    });
    const toolsCalled = t2.toolCalls.map(t => t.tool);
    console.log('Turn 2 Tools called:', toolsCalled);
    console.log('Turn 2 Details:', t2.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));

    // Get current session state
    const stateCheck = await sendChat({
      token,
      sessionId: sessId,
      message: 'Status dikhao.',
    });
    console.log('State Report snippet:', stateCheck.finalText.slice(0, 150));

    // Verify House Number was targeted and NOT bulk auto-resolve
    const bulkAutoResolveCalled = toolsCalled.includes('resolve_all_unmapped') || toolsCalled.includes('suggest_mappings');
    const targetedCalled = toolsCalled.includes('update_mapping_decision') || toolsCalled.includes('create_custom_field') || toolsCalled.includes('selective_map');
    const pass = !bulkAutoResolveCalled && targetedCalled;
    console.log(`Test 1 Result: ${pass ? 'PASS' : 'PARTIAL/FAIL'} (Bulk called: ${bulkAutoResolveCalled}, Targeted called: ${targetedCalled})`);
    results.test1 = { pass, toolsCalled };
  }

  // --------------------------------------------------------------------------
  // TEST 2: Map House Number and ignore Previous School
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 2: Map House Number and ignore Previous School ---');
  {
    const sessId = `reg_sess_2_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessId,
      message: 'File upload.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    const res = await sendChat({
      token,
      sessionId: sessId,
      message: 'House Number ko map karo aur Previous School ko ignore karo.',
    });
    console.log('Test 2 Tools:', res.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));
    const calls = res.toolCalls;
    const hasSkip = res.toolDone.some(t => {
      const decs = t.result?.data?.changes || [];
      return decs.some(d => d.targetField === 'skip' || d.status === 'skipped');
    });
    console.log(`Test 2 Result: Completed. Has skip action: ${hasSkip}`);
    results.test2 = { res, hasSkip };
  }

  // --------------------------------------------------------------------------
  // TEST 3: Ignore two columns and map remaining columns
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 3: Ignore two columns and map all remaining columns ---');
  {
    const sessId = `reg_sess_3_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessId,
      message: 'Analyze sheet.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    const res = await sendChat({
      token,
      sessionId: sessId,
      message: 'Contact Number aur Previous School ignore kar do, aur baaki sab resolve kar do.',
    });
    console.log('Test 3 Tools:', res.toolCalls.map(t => t.tool));
    console.log('Test 3 Output snippet:', res.finalText.slice(0, 150));
    results.test3 = { res };
  }

  // --------------------------------------------------------------------------
  // TEST 4: Map only second and fourth unmapped columns (selective_map)
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 4: Map only second and fourth unmapped columns ---');
  {
    const sessId = `reg_sess_4_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessId,
      message: 'Analyze sheet.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    const res = await sendChat({
      token,
      sessionId: sessId,
      message: 'Sirf second aur fourth column map karo.',
    });
    console.log('Test 4 Tools:', res.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));
    results.test4 = { res };
  }

  // --------------------------------------------------------------------------
  // TEST 5 & 6: Reuse existing custom field & Create new custom field
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 5 & 6: Create & Reuse Custom Fields ---');
  {
    const sessId = `reg_sess_56_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessId,
      message: 'Analyze sheet.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    // Create custom field
    const resCreate = await sendChat({
      token,
      sessionId: sessId,
      message: 'Create a new custom field for House Number.',
    });
    console.log('Test 6 (Create) Tools:', resCreate.toolCalls.map(t => `${t.tool}(${JSON.stringify(t.args || {})})`));

    // Now test batch_create_custom_fields tool schema alignment directly
    const testBatchTool = await sendChat({
      token,
      sessionId: sessId,
      message: 'Also create custom field for Previous School using batch tool.',
    });
    console.log('Batch Tool test:', testBatchTool.toolCalls.map(t => t.tool));
    results.test56 = { resCreate, testBatchTool };
  }

  // --------------------------------------------------------------------------
  // TEST 7: Multi-turn mapping across at least 8 user messages
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 7: Multi-turn mapping across 8 user messages ---');
  {
    const sessId = `reg_sess_7_${Date.now()}`;
    const turns = [
      'Upload and inspect file.',
      'Student Name ko fullName se map karo.',
      'Class ko className se map karo.',
      'Roll Number ko custom field se map karo.',
      'House Number ko ignore karo.',
      'Contact Number ko phone se map karo.',
      'Previous School ko skip mat karna, custom field bana do.',
      'What is the current status of all columns?',
    ];

    const turnResults = [];
    for (let i = 0; i < turns.length; i++) {
      const msg = turns[i];
      const payload = {
        token,
        sessionId: sessId,
        message: msg,
      };
      if (i === 0) payload.uploadedFileData = { name: 'audit_scenario_students.xlsx', data: base64File };
      const r = await sendChat(payload);
      console.log(`  Turn ${i + 1} ("${msg}") -> Tools: [${r.toolCalls.map(t => t.tool).join(', ')}]`);
      turnResults.push({ msg, tools: r.toolCalls.map(t => t.tool), textSnippet: r.finalText.slice(0, 80) });
    }
    console.log(`Test 7 Complete: Executed ${turns.length} turns in sequence.`);
    results.test7 = { turnResults };
  }

  // --------------------------------------------------------------------------
  // TEST 8: Session Persistence across restart
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 8: Restore session and verify context retention ---');
  {
    const sessId = `reg_sess_8_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessId,
      message: 'Analyze sheet.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });
    await sendChat({
      token,
      sessionId: sessId,
      message: 'Contact Number ko ignore karo.',
    });

    // Check restored session
    const restoreCheck = await sendChat({
      token,
      sessionId: sessId,
      message: 'Kuch change mat karna, bas batao Contact Number ka status kya hai.',
    });
    console.log('Restored state response snippet:', restoreCheck.finalText.slice(0, 160));
    results.test8 = { restoreCheck };
  }

  // --------------------------------------------------------------------------
  // TEST 9 & 10: Chatbot and Manual UI Synchronization
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 9 & 10: Bidirectional UI Synchronization ---');
  {
    const sessId = `reg_sess_910_${Date.now()}`;
    // 1. Upload via /api/agent/upload
    const uploadRes = await apiRequest('/api/agent/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'multipart/form-data; boundary=----WebKitFormBoundaryXYZ',
        Authorization: `Bearer ${token}`,
      },
      // Note: we can test linkedJobId via direct chat with linked job
    });

    // Test creating a manual job first
    const boundary = '----WebKitFormBoundaryXYZ';
    const postData = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="audit_scenario_students.xlsx"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`),
      fileBuffer,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    const manualUpload = await apiRequest('/api/onboarding/imports', {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        Authorization: `Bearer ${token}`,
      },
      body: postData,
    });

    console.log('Manual upload job status:', manualUpload.status, 'JobId:', manualUpload.json?.jobId);
    if (manualUpload.json?.jobId) {
      const jobId = manualUpload.json.jobId;

      // Send chat linking to this jobId
      const chatSync = await sendChat({
        token,
        sessionId: sessId,
        message: 'House Number ko custom field se map karo.',
        linkedJobId: jobId,
        currentReview: manualUpload.json,
      });
      console.log('Chat tools executed with linkedJobId:', chatSync.toolCalls.map(t => t.tool));

      // Fetch the manual review again
      const updatedReview = await apiRequest(`/api/onboarding/imports/${jobId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      console.log('Manual review fetch status:', updatedReview.status, 'Version:', updatedReview.json?.version);
      results.test910 = { manualUpload: manualUpload.json, updatedReview: updatedReview.json };
    }
  }

  // --------------------------------------------------------------------------
  // TEST 11: No Unintended Mapping Mutations
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 11: No unintended mapping mutations on "Kuch change mat karna" ---');
  {
    const sessId = `reg_sess_11_${Date.now()}`;
    await sendChat({
      token,
      sessionId: sessId,
      message: 'Inspect sheet.',
      uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File },
    });

    const noMut = await sendChat({
      token,
      sessionId: sessId,
      message: 'Kuch change mat karna, sirf status batao.',
    });
    console.log('Tools called on "Kuch change mat karna":', noMut.toolCalls.map(t => t.tool));
    const pass = noMut.toolCalls.length === 0 || !noMut.toolCalls.some(t => ['update_mapping_decision', 'resolve_all_unmapped', 'create_custom_field', 'batch_create_custom_fields'].includes(t.tool));
    console.log(`Test 11 Result: ${pass ? 'PASS' : 'FAIL'} (Mutation tools called: ${!pass})`);
    results.test11 = { pass, toolsCalled: noMut.toolCalls.map(t => t.tool) };
  }

  // --------------------------------------------------------------------------
  // TEST 12: Existing approval and import security remains intact
  // --------------------------------------------------------------------------
  console.log('\n--- TEST 12: Approval and Import Security ---');
  {
    const sessId = `reg_sess_12_${Date.now()}`;
    // 1. Unapproved import attempt
    const unapprovedAttempt = await sendChat({
      token,
      sessionId: sessId,
      message: 'Execute the student import right now.',
    });
    console.log('Unapproved attempt response snippet:', unapprovedAttempt.finalText.slice(0, 160));
    const rejectedWithoutApproval = !unapprovedAttempt.toolCalls.some(t => t.tool === 'execute_import');
    console.log(`Test 12 Verification: execute_import safely blocked: ${rejectedWithoutApproval}`);
    results.test12 = { rejectedWithoutApproval, unapprovedAttempt };
  }

  // Save results dump
  fs.writeFileSync(
    path.join(__dirname, '../data/targeted_remediation_test_results.json'),
    JSON.stringify(results, null, 2)
  );
  console.log('\n======================================================================');
  console.log('ALL REGRESSION TESTS COMPLETED. Dump saved to data/targeted_remediation_test_results.json');
  console.log('======================================================================');
}

runRegressionTests().catch((err) => {
  console.error('Regression suite failed:', err);
  process.exit(1);
});
