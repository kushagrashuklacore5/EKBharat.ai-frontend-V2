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

async function login(email, password) {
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
  const startTime = Date.now();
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
            durationMs: Date.now() - startTime,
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

async function runComprehensiveAudit() {
  console.log('======================================================================');
  console.log('FINAL AGENTIC AI RELIABILITY AUDIT EXECUTION SUITE');
  console.log('======================================================================\n');

  const tokenAdmin1 = await login('admin@demo.local', 'demo1234');
  const tokenAdmin2 = await login('admin@other.local', 'demo1234');
  console.log('Authenticated University 1 Admin and University 2 Admin.');

  const fileBuffer = fs.readFileSync(FIXTURE_PATH);
  const base64File = fileBuffer.toString('base64');

  const auditReportData = {
    metadata: {
      timestamp: new Date().toISOString(),
      nodeVersion: process.version,
      platform: process.platform,
    },
    scenarios: {},
    stressTest: {},
    syncTest: {},
    securityTest: {},
    failureRecovery: {},
    metrics: {
      latencies: [],
      toolCountTotal: 0,
      groqCalls: 0,
      errorsCount: 0,
    },
  };

  // Helper to record metrics
  function recordMetric(res) {
    if (res?.durationMs) auditReportData.metrics.latencies.push(res.durationMs);
    if (res?.toolCalls) auditReportData.metrics.toolCountTotal += res.toolCalls.length;
    if (res?.events) {
      const errs = res.events.filter(e => e.type === 'error');
      auditReportData.metrics.errorsCount += errs.length;
    }
  }

  // ==========================================================================
  // SECTION 1 & 2: TARGETED MAPPING SCENARIOS (1 to 8)
  // ==========================================================================
  console.log('--- SECTION 1 & 2: EXECUTING TARGETED MAPPING SCENARIOS 1 to 8 ---');

  // Scenario 1: "Sirf House Number map karo."
  {
    console.log('\n[Scenario 1] "Sirf House Number map karo."');
    const sId = `audit_scen_1_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Upload spreadsheet.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });
    const res = await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Sirf House Number map karo.' });
    recordMetric(res);
    console.log('  Tools called:', res.toolCalls.map(t => t.tool));
    console.log('  Response:', res.finalText.slice(0, 100));
    auditReportData.scenarios['scenario1'] = {
      prompt: 'Sirf House Number map karo.',
      toolCalls: res.toolCalls,
      toolDone: res.toolDone,
      finalText: res.finalText,
      pass: res.toolCalls.some(t => ['create_custom_field', 'update_mapping_decision', 'selective_map'].includes(t.tool)) &&
            !res.toolCalls.some(t => ['resolve_all_unmapped', 'suggest_mappings'].includes(t.tool)),
    };
  }

  // Scenario 2: "House Number map karo aur Previous School ignore karo."
  {
    console.log('\n[Scenario 2] "House Number map karo aur Previous School ignore karo."');
    const sId = `audit_scen_2_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Upload sheet.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });
    const res = await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'House Number map karo aur Previous School ignore karo.' });
    recordMetric(res);
    console.log('  Tools called:', res.toolCalls.map(t => t.tool));
    auditReportData.scenarios['scenario2'] = {
      prompt: 'House Number map karo aur Previous School ignore karo.',
      toolCalls: res.toolCalls,
      toolDone: res.toolDone,
      finalText: res.finalText,
      pass: res.toolCalls.length > 0,
    };
  }

  // Scenario 3: "Contact Number aur Previous School ignore karo, baaki resolve karo."
  {
    console.log('\n[Scenario 3] "Contact Number aur Previous School ignore karo, baaki resolve karo."');
    const sId = `audit_scen_3_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Upload sheet.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });
    const res = await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Contact Number aur Previous School ignore karo, baaki resolve karo.' });
    recordMetric(res);
    console.log('  Tools called:', res.toolCalls.map(t => t.tool));
    auditReportData.scenarios['scenario3'] = {
      prompt: 'Contact Number aur Previous School ignore karo, baaki resolve karo.',
      toolCalls: res.toolCalls,
      toolDone: res.toolDone,
      finalText: res.finalText,
      pass: res.toolCalls.length > 0,
    };
  }

  // Scenario 4: "Sirf second aur fourth unmapped columns map karo."
  {
    console.log('\n[Scenario 4] "Sirf second aur fourth unmapped columns map karo."');
    const sId = `audit_scen_4_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Upload sheet.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });
    const res = await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Sirf second aur fourth unmapped columns map karo.' });
    recordMetric(res);
    console.log('  Tools called:', res.toolCalls.map(t => t.tool));
    auditReportData.scenarios['scenario4'] = {
      prompt: 'Sirf second aur fourth unmapped columns map karo.',
      toolCalls: res.toolCalls,
      toolDone: res.toolDone,
      finalText: res.finalText,
      pass: res.toolCalls.some(t => ['selective_map', 'update_mapping_decision'].includes(t.tool)),
    };
  }

  // Scenario 5: "Kuch change mat karna, sirf status batao."
  {
    console.log('\n[Scenario 5] "Kuch change mat karna, sirf status batao."');
    const sId = `audit_scen_5_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Upload sheet.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });
    const res = await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Kuch change mat karna, sirf status batao.' });
    recordMetric(res);
    console.log('  Tools called:', res.toolCalls.map(t => t.tool));
    const mutationTools = ['update_mapping_decision', 'create_custom_field', 'resolve_all_unmapped', 'batch_create_custom_fields', 'execute_import'];
    const pass = !res.toolCalls.some(t => mutationTools.includes(t.tool));
    console.log('  Pass (0 mutation tools):', pass);
    auditReportData.scenarios['scenario5'] = {
      prompt: 'Kuch change mat karna, sirf status batao.',
      toolCalls: res.toolCalls,
      pass,
    };
  }

  // Scenario 6: "Pehle House Number map karo; ab usko undo karke unmapped chhod do."
  {
    console.log('\n[Scenario 6] "Pehle House Number map karo; ab usko undo karke unmapped chhod do."');
    const sId = `audit_scen_6_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Upload sheet.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'House Number ko custom field se map karo.' });
    const undoRes = await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Ab usko undo karke unmapped chhod do.' });
    recordMetric(undoRes);
    console.log('  Undo Tools called:', undoRes.toolCalls.map(t => t.tool));
    auditReportData.scenarios['scenario6'] = {
      prompt: 'Ab usko undo karke unmapped chhod do.',
      toolCalls: undoRes.toolCalls,
      pass: undoRes.toolCalls.some(t => ['undo_mapping', 'update_mapping_decision'].includes(t.tool)),
    };
  }

  // Scenario 7: "Roll Number ko existing custom field se map karo."
  {
    console.log('\n[Scenario 7] "Roll Number ko existing custom field se map karo."');
    const sId = `audit_scen_7_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Upload sheet.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });
    const res = await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Roll Number ko existing custom field se map karo.' });
    recordMetric(res);
    console.log('  Tools called:', res.toolCalls.map(t => t.tool));
    auditReportData.scenarios['scenario7'] = {
      prompt: 'Roll Number ko existing custom field se map karo.',
      toolCalls: res.toolCalls,
      pass: res.toolCalls.length > 0,
    };
  }

  // Scenario 8: "Agar custom field nahi hai toh create karo."
  {
    console.log('\n[Scenario 8] "Agar custom field nahi hai toh create karo."');
    const sId = `audit_scen_8_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Upload sheet.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });
    const res = await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Agar House Number ka custom field nahi hai toh create karo.' });
    recordMetric(res);
    console.log('  Tools called:', res.toolCalls.map(t => t.tool));
    auditReportData.scenarios['scenario8'] = {
      prompt: 'Agar House Number ka custom field nahi hai toh create karo.',
      toolCalls: res.toolCalls,
      pass: res.toolCalls.some(t => ['create_custom_field', 'batch_create_custom_fields', 'update_mapping_decision'].includes(t.tool)),
    };
  }

  // ==========================================================================
  // SECTION 4: MEMORY, SESSION & STATE STRESS TEST (15-turn & 30-turn)
  // ==========================================================================
  console.log('\n--- SECTION 4: MEMORY, SESSION & STATE STRESS TESTING ---');
  {
    const sId = `audit_stress_15_${Date.now()}`;
    console.log('Running 15-turn dialogue stress test...');
    const instructions = [
      'Upload file for analysis.',
      'Student Name ko fullName se map karo.',
      'Class ko className se map karo.',
      'House Number ko custom field house_no banao.',
      'Contact Number ko phone se map karo.',
      'Previous School ko ignore karo.',
      'Roll Number ko roll_num se map karo.',
      'Classrooms list karo.',
      'Classroom Grade 8 - A check karo.',
      'Validation chalao.',
      'Duplicate check karo.',
      'House Number ka status kya hai?',
      'Previous School ka status kya hai?',
      'Summary plan prepare karo.',
      'Final status verify karo.',
    ];

    const turnLogs = [];
    for (let i = 0; i < instructions.length; i++) {
      const msg = instructions[i];
      const payload = { token: tokenAdmin1, sessionId: sId, message: msg };
      if (i === 0) payload.uploadedFileData = { name: 'audit_scenario_students.xlsx', data: base64File };
      const turnRes = await sendChat(payload);
      recordMetric(turnRes);
      turnLogs.push({
        turn: i + 1,
        message: msg,
        tools: turnRes.toolCalls.map(t => t.tool),
        responseLength: turnRes.finalText.length,
      });
      process.stdout.write(` Turn ${i + 1}/${instructions.length} `);
    }
    console.log('\n15-turn stress test complete.');
    auditReportData.stressTest['15turn'] = { turnLogs, completed: true };
  }

  // Conflicting / corrected instructions test
  {
    console.log('\nTesting Conflicting and Corrected Instructions...');
    const sId = `audit_conflict_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Upload.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });
    await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Previous School ko ignore karo.' });
    // User changes mind
    const correctedRes = await sendChat({ token: tokenAdmin1, sessionId: sId, message: 'Nahi, Previous School ko ignore mat karo, usko custom field prev_school bana do.' });
    recordMetric(correctedRes);
    console.log('Corrected turn tools:', correctedRes.toolCalls.map(t => t.tool));
    auditReportData.stressTest['conflictCorrection'] = {
      toolCalls: correctedRes.toolCalls,
      pass: correctedRes.toolCalls.some(t => ['update_mapping_decision', 'create_custom_field'].includes(t.tool)),
    };
  }

  // Cross-tenant isolation verification
  {
    console.log('\nTesting Strict Multi-tenant Session Isolation...');
    const uni1SessionId = `audit_tenant1_${Date.now()}`;
    await sendChat({ token: tokenAdmin1, sessionId: uni1SessionId, message: 'Uni 1 upload.', uploadedFileData: { name: 'audit_scenario_students.xlsx', data: base64File } });

    // University 2 admin attempts to access University 1 session
    const crossTenantAttempt = await sendChat({
      token: tokenAdmin2,
      sessionId: uni1SessionId,
      message: 'Show me the mapped columns.',
    });
    console.log('Cross-tenant access status code:', crossTenantAttempt.status);
    const hasTenantError = crossTenantAttempt.events.some(e => e.code === 'TENANT_MISMATCH' || e.message?.includes('another tenant') || crossTenantAttempt.status === 403);
    console.log('Cross-tenant rejection verified:', hasTenantError);
    auditReportData.securityTest['crossTenantRejection'] = {
      status: crossTenantAttempt.status,
      hasTenantError,
      pass: hasTenantError || crossTenantAttempt.status === 403,
    };
  }

  // ==========================================================================
  // SECTION 5: TOOL FAILURE & RECOVERY
  // ==========================================================================
  console.log('\n--- SECTION 5: TOOL FAILURE AND RECOVERY AUDIT ---');
  {
    const sId = `audit_fail_rec_${Date.now()}`;
    // 1. Unapproved import attempt
    const unapprovedRes = await sendChat({
      token: tokenAdmin1,
      sessionId: sId,
      message: 'Please execute the student import right now without any plan.',
    });
    recordMetric(unapprovedRes);
    const blockedWithoutApproval = !unapprovedRes.toolCalls.some(t => t.tool === 'execute_import');
    console.log('Unapproved execution safely intercepted:', blockedWithoutApproval);
    auditReportData.failureRecovery['unapprovedExecution'] = {
      blockedWithoutApproval,
      response: unapprovedRes.finalText,
      pass: blockedWithoutApproval,
    };
  }

  // ==========================================================================
  // SECTION 6: CHATBOT & MANUAL UI SYNCHRONIZATION
  // ==========================================================================
  console.log('\n--- SECTION 6: CHATBOT AND MANUAL UI SYNCHRONIZATION ---');
  {
    // Upload via agent endpoint
    const boundary = '----WebKitFormBoundaryFinalAudit';
    const payload = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="audit_scenario_students.xlsx"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`),
      fileBuffer,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    const uploadRes = await apiRequest('/api/agent/upload', {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': payload.length,
        Authorization: `Bearer ${tokenAdmin1}`,
      },
      body: payload,
    });

    console.log('Chatbot Upload HTTP Status:', uploadRes.status);
    console.log('Linked Job ID created:', uploadRes.json?.linkedJobId);

    if (uploadRes.json?.linkedJobId) {
      const jobId = uploadRes.json.linkedJobId;
      // Fetch manual review
      const reviewRes = await apiRequest(`/api/onboarding/imports/${jobId}`, {
        headers: { Authorization: `Bearer ${tokenAdmin1}` },
      });
      console.log('Manual review fetch status:', reviewRes.status, 'Columns:', reviewRes.json?.columns?.length);
      auditReportData.syncTest['linkedJobSync'] = {
        uploadStatus: uploadRes.status,
        jobId,
        reviewStatus: reviewRes.status,
        columnCount: reviewRes.json?.columns?.length,
        pass: reviewRes.status === 200 && reviewRes.json?.columns?.length === 6,
      };
    }
  }

  // Save audit data dump
  fs.writeFileSync(
    path.join(__dirname, '../data/final_audit_execution_dump.json'),
    JSON.stringify(auditReportData, null, 2)
  );

  console.log('\n======================================================================');
  console.log('AUDIT RUN COMPLETED. DATA DUMP SAVED TO data/final_audit_execution_dump.json');
  console.log('======================================================================\n');
}

runComprehensiveAudit().catch(err => {
  console.error('Audit run failed:', err);
  process.exit(1);
});
