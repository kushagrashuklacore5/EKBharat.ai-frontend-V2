/**
 * Command-line demo: starts the agent with an in-memory database and the demo school, then plays the admin
 * through the import API (the same calls the web app makes) with the sample spreadsheets in samples/.
 *   npm run demo
 * With an AI key in .env, the messy spreadsheet's columns are mapped by the AI; without one, only the
 * columns whose headers match exactly are mapped and the rest wait for the admin.
 */
const fs = require('fs');
const path = require('path');
process.env.SOA_IN_MEMORY = 'true';
process.env.SOA_PORT = process.env.SOA_DEMO_PORT || '5156';
const { start } = require('../src/standalone/server');

const BASE = `http://localhost:${process.env.SOA_PORT}/api`;
const SAMPLES = path.resolve(__dirname, '../../samples');
const step = (t) => console.log(`\n=== ${t}`);

async function call(method, url, token, body) {
  const r = await fetch(`${BASE}${url}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${url} -> ${r.status} ${JSON.stringify(json.error || json)}`);
  return json;
}
async function upload(token, file) {
  const fd = new FormData();
  fd.append('file', new Blob([fs.readFileSync(path.join(SAMPLES, file))]), file);
  const r = await fetch(`${BASE}/onboarding/imports`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
  const json = await r.json();
  if (!r.ok) throw new Error(`upload ${file} -> ${r.status} ${JSON.stringify(json.error)}`);
  return json;
}
const columns = (review) => review.columns.map((c) => `  ${c.sourceColumn.padEnd(18)} -> ${c.status}${c.targetField ? ` ${c.targetField}` : ''}${c.decidedBy ? ` (${c.decidedBy}${c.confidence != null ? `, ${c.confidence}` : ''})` : ''}`).join('\n');

async function main() {
  const { server } = await start();
  try {
    const health = await (await fetch(`${BASE}/health`)).json();
    step(`AI column mapping: ${health.ai.configured ? `on (${health.ai.provider})` : `off (${health.ai.reason})`}; setup emails: ${health.email}`);
    const { token } = await (await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@demo.local', password: 'demo1234' }) })).json();

    step('1. Upload samples/students-template-format.xlsx');
    const a = await upload(token, 'students-template-format.xlsx');
    console.log(columns(a));
    console.log(`  rows: ${a.summary.rows.valid} valid, ${a.summary.rows.invalid} invalid; ready to approve: ${a.approvalReady}`);
    await call('POST', `/onboarding/imports/${a.jobId}/approve`, token, {});
    const ex = await call('POST', `/onboarding/imports/${a.jobId}/execute`, token, {});
    step(`Imported: ${ex.totals.created} students created, ${ex.totals.assigned} placed in classes, ${ex.totals.failed} failed`);
    if (ex.rows[0]?.email?.status === 'skipped') {
      await call('POST', `/onboarding/imports/${a.jobId}/rows/2/password`, token, { password: 'Welcome@2026' });
      console.log('  Email is off: the admin set the first password for row 2 (Ananya Iyer / Welcome@2026).');
    }

    step('2. Upload samples/students-messy.xlsx (abbreviated, misspelled headers)');
    const b = await upload(token, 'students-messy.xlsx');
    console.log(columns(b));
    console.log(`  ${b.summary.columns.mapped} of ${b.summary.columns.total} columns mapped; ${b.summary.blockingIssues} blocking issue(s) for the admin to resolve in the web app.`);

    const { students } = await call('GET', '/directory/students', token);
    step(`School now has ${students.length} students. Run "npm start" and open http://localhost:5055 for the web app.`);
  } finally {
    server.close();
    setTimeout(() => process.exit(0), 200);
  }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
