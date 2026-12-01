// [standalone audit] Tests for the standalone host (backend/src/standalone/server.js): login, sessions, roles and
// school (tenant) isolation through the real HTTP stack, on an in-memory embedded PostgreSQL. No network, no AI.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/standalone/server');
const { openEmbeddedDatabase } = require('../src/standalone/embeddedDatabase');
const { seedDemoSchool } = require('../src/standalone/demoSeed');

const SECRET = 'standalone-test-secret-'.padEnd(48, 'x');
const SAMPLE = path.resolve(__dirname, '../../samples/students-template-format.xlsx');
let db; let server; let base;

async function call(method, p, { token, body } = {}) {
  const r = await fetch(`${base}${p}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
async function upload(token) {
  const fd = new FormData();
  fd.append('file', new Blob([fs.readFileSync(SAMPLE)]), 'students.xlsx');
  const r = await fetch(`${base}/api/onboarding/imports`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
  return { status: r.status, body: await r.json() };
}
const login = async (email) => (await call('POST', '/api/auth/login', { body: { email, password: 'demo1234' } })).body.token;

before(async () => {
  db = await openEmbeddedDatabase();
  await seedDemoSchool(db.sql);
  const hash = bcrypt.hashSync('demo1234', 4);
  await db.sql.run("INSERT INTO universities (id, name, area, subscriptionPlan) VALUES (2, 'Other School', '', 'professional')");
  await db.sql.run("INSERT INTO users (id, name, email, password, role, university_id, isApproved) VALUES (60, 'Other Admin', 'other.admin@x.test', ?, 'admin', 2, 1), (61, 'A Mentor', 'mentor@demo.local', ?, 'mentor', 1, 1)", [hash, hash]);
  const { app } = createApp({ sql: db.sql, secret: SECRET, env: {} });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server && server.close(); await db.close(); });

describe('sessions and roles', () => {
  it('bad password, no token and a forged token are refused', async () => {
    assert.equal((await call('POST', '/api/auth/login', { body: { email: 'admin@demo.local', password: 'x' } })).status, 401);
    assert.equal((await call('GET', '/api/onboarding/fields')).status, 401);
    assert.equal((await call('GET', '/api/onboarding/fields', { token: jwt.sign({ userId: 1, universityId: 1, role: 'admin' }, 'other') })).status, 401);
  });

  it('only admins can use the import API; a token that lies about the role is re-checked against the DB', async () => {
    assert.equal((await call('GET', '/api/onboarding/fields', { token: await login('mentor@demo.local') })).status, 403);
    const lying = jwt.sign({ userId: 61, universityId: 1, role: 'admin' }, SECRET); // a mentor claiming admin
    assert.equal((await call('GET', '/api/onboarding/fields', { token: lying })).status, 403);
    assert.equal((await call('GET', '/api/directory/students', { token: await login('mentor@demo.local') })).status, 403);
  });
});

describe('school isolation', () => {
  it('an import is private to its school; created students are listed only for that school', async () => {
    const admin1 = await login('admin@demo.local');
    const admin2 = await login('other.admin@x.test');
    const up = await upload(admin1);
    assert.equal(up.status, 201);
    for (const [m, p] of [['GET', ''], ['POST', '/approve'], ['POST', '/execute']]) {
      assert.equal((await call(m, `/api/onboarding/imports/${up.body.jobId}${p}`, { token: admin2, body: m === 'POST' ? {} : undefined })).status, 404, p);
    }
    assert.equal((await call('POST', `/api/onboarding/imports/${up.body.jobId}/approve`, { token: admin1, body: {} })).status, 200);
    const ex = await call('POST', `/api/onboarding/imports/${up.body.jobId}/execute`, { token: admin1, body: {} });
    assert.equal(ex.body.totals.created, 6);
    assert.equal((await call('GET', '/api/directory/students', { token: admin1 })).body.students.length, 6);
    assert.deepEqual((await call('GET', '/api/directory/students', { token: admin2 })).body.students, []);
    const rows = await db.sql.all("SELECT DISTINCT university_id FROM users WHERE role = 'student'");
    assert.deepEqual(rows.map((r) => r.university_id), [1]);
  });
});

describe('public routes', () => {
  it('health reports AI and email state without secrets; the setup link rejects a made-up token', async () => {
    const h = await call('GET', '/api/health');
    assert.deepEqual([h.status, h.body.ai.configured], [200, false]);
    const bad = await call('POST', '/api/student-setup/check', { body: { token: 'A'.repeat(43) } });
    assert.ok(bad.status >= 400 && /^LINK_/.test(bad.body.error.code), JSON.stringify(bad.body));
  });
});
