'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');

const BASE_URL = 'http://localhost:5055';
const FIXTURE_PATH = path.join(__dirname, 'fixtures/audit_scenario_students.xlsx');

async function loginAdmin(email = 'admin@demo.local', password = 'demo1234') {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ email, password });
    const req = http.request(
      `${BASE_URL}/api/auth/login`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      (res) => {
        let body = '';
        res.on('data', (d) => (body += d));
        res.on('end', () => {
          const j = JSON.parse(body);
          resolve(j.token);
        });
      }
    );
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function uploadFileViaAgent(token) {
  const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
  const fileBuffer = fs.readFileSync(FIXTURE_PATH);

  const payload = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="audit_scenario_students.xlsx"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`),
    fileBuffer,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);

  return new Promise((resolve, reject) => {
    const req = http.request(
      `${BASE_URL}/api/agent/upload`,
      {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': payload.length,
          Authorization: `Bearer ${token}`,
        },
      },
      (res) => {
        let body = '';
        res.on('data', (d) => (body += d));
        res.on('end', () => {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function testSync() {
  console.log('Testing Chatbot Upload and Manual UI Sync...');
  const token = await loginAdmin();
  console.log('Logged in.');

  const uploadRes = await uploadFileViaAgent(token);
  console.log('Upload Response:', uploadRes);

  if (uploadRes.data?.linkedJobId) {
    const jobId = uploadRes.data.linkedJobId;
    console.log(`\nLinked JobId successfully created: ${jobId}`);

    // Verify manual UI can fetch this job via GET /api/onboarding/imports/:jobId
    const getJob = await new Promise((resolve, reject) => {
      http.get(
        `${BASE_URL}/api/onboarding/imports/${jobId}`,
        { headers: { Authorization: `Bearer ${token}` } },
        (res) => {
          let b = '';
          res.on('data', (d) => (b += d));
          res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(b) }));
        }
      ).on('error', reject);
    });

    console.log(`GET /api/onboarding/imports/${jobId} -> Status: ${getJob.status}`);
    console.log(`   Job State: ${getJob.body?.state}`);
    console.log(`   Job Columns count: ${getJob.body?.columns?.length}`);
    console.log(`   Unresolved count: ${getJob.body?.unresolvedColumns?.length}`);

    // Verify that chatbot mapping updates this job
    const { createOnboardingTools } = require('../backend/src/agent/onboardingTools');
    // Direct verification of tool parameter alignment
    console.log('\nVerifying Tool Schema Execution directly...');
    const { openEmbeddedDatabase } = require('../backend/src/standalone/embeddedDatabase');
    const sql = await openEmbeddedDatabase();
    const sessionStore = new Map();
    sessionStore.set(uploadRes.data.sessionId, {
      sessionId: uploadRes.data.sessionId,
      linkedJobId: jobId,
      currentMapping: {
        guard: { mapping: [] },
        unresolvedColumns: ['House Number', 'Roll Number', 'Previous School'],
      },
    });

    const tools = createOnboardingTools({ sql, sessionStore });

    // Test batch_create_custom_fields with schema arguments: { columns: ["House Number"] }
    console.log('\nInvoking batch_create_custom_fields with LLM schema args { columns: ["House Number"] }...');
    const batchRes = await tools.batch_create_custom_fields({
      sessionId: uploadRes.data.sessionId,
      universityId: 1,
      userId: '1',
      columns: ['House Number'],
    });
    console.log('batch_create_custom_fields result:', batchRes);

    // Test selective_map with schema args: { columnIndices: [1] }
    console.log('\nInvoking selective_map with { columnNames: ["Roll Number"] }...');
    const selRes = await tools.selective_map({
      sessionId: uploadRes.data.sessionId,
      universityId: 1,
      userId: '1',
      columnNames: ['Roll Number'],
    });
    console.log('selective_map result:', selRes);

    // Test update_mapping_decision with action: "skip"
    console.log('\nInvoking update_mapping_decision with action: "skip"...');
    const skipRes = await tools.update_mapping_decision({
      sessionId: uploadRes.data.sessionId,
      decisions: [{ sourceColumn: 'Previous School', action: 'skip' }],
    });
    console.log('update_mapping_decision result:', skipRes);
  }
}

testSync().catch(console.error);
