import assert from 'node:assert/strict'
import { createHmac, generateKeyPairSync, sign } from 'node:crypto'
import http from 'node:http'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'

const dir = mkdtempSync(join(tmpdir(), 'vidya-'))
writeFileSync(join(dir, 'x'), '')
const seen = []
let links = 0, valid = 'tok-1'
const api = http.createServer((req, res) => {
  seen.push(`${req.method} ${req.url} ${req.headers.authorization ?? ''} ${req.headers.cookie ?? ''}`)
  const send = (s, b) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)) }
  if (req.url === '/api/auth/magic-link') { links++; return send(200, { devLink: `http://x/#token=m${links}` }) }
  if (req.url === '/api/auth/verify') return send(200, { sessionToken: valid })
  if (req.headers.authorization !== `Bearer ${valid}`) return send(401, {})
  send(200, { ok: true })
})
await new Promise((r) => api.listen(0, r))
Object.assign(process.env, {
  VIDYA_PORT: '5599', TUTOR_API_URL: `http://127.0.0.1:${api.address().port}`, VIDYA_DB: join(dir, 'v.sqlite'),
  GOOGLE_CLIENT_ID: 'client', VIDYA_OWNER_EMAILS: 'boss@x.in', VIDYA_LIMIT_SECONDS: '300', VIDYA_CLASS_SECONDS: '120',
})
const { charge, remaining, start, verifyIdToken } = await import('./vidya-gateway.mjs')
const g = start()
await new Promise((r) => g.once('listening', r))
const db = new DatabaseSync(process.env.VIDYA_DB)
const secret = db.prepare("select v from meta where k='secret'").get().v
const cookieFor = (sub, exp = Date.now() / 1000 + 999) => { const x = `${Buffer.from(sub).toString('base64url')}.${Math.floor(exp)}`; return `vidya_s=${x}.${createHmac('sha256', secret).update(x).digest('base64url')}` }
const add = (sub, email, used = 0, taught = 0) => db.prepare('insert into visitor (sub,email,name,used,taught) values (?,?,?,?,?)').run(sub, email, 'n', used, taught)
const call = (path, sub, method = 'GET', body) => fetch(`http://127.0.0.1:5599/vidya-api${path}`, { method, body, headers: { ...(sub ? { cookie: sub.includes('=') ? sub : cookieFor(sub) } : {}), ...(method !== 'GET' ? { origin: 'http://localhost:5173' } : {}) } })
test.after(() => { g.close(); api.close(); g.closeAllConnections(); api.closeAllConnections() })

test('meter: five minutes in total, two in class, skipping beats is not free', () => {
  let u = { used: 0, taught: 0, last: 0, lastTeach: 0 }, now = 1000
  u = charge(u, now, true)
  for (let i = 0; i < 24; i++) u = charge(u, (now += 5), true)
  assert.deepEqual([u.used, u.taught], [120, 120])
  assert.deepEqual(remaining(u, 300, 120), { left: 180, teachLeft: 0 })
  for (let i = 0; i < 36; i++) u = charge(u, (now += 5), false)
  assert.deepEqual(remaining(u, 300, 120), { left: 0, teachLeft: 0 })
  assert.equal(charge({ used: 0, taught: 0, last: 1, lastTeach: 0 }, 9999, false).used, 10)
  // other requests between teaching signs do not hide class time
  let t = charge({ used: 0, taught: 0, last: 0, lastTeach: 0 }, 100, true)
  t = charge(charge(t, 105, false), 110, true)
  assert.equal(t.taught, 10)
})

test('google token: signature, audience, expiry and verified email are all required', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const keys = [{ ...publicKey.export({ format: 'jwk' }), kid: 'k' }]
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const make = (o = {}, head = { alg: 'RS256', kid: 'k' }) => { const x = `${b(head)}.${b({ iss: 'https://accounts.google.com', aud: 'client', sub: '1', email: 'A@x.in', email_verified: true, iat: 1000, exp: 2000, ...o })}`; return `${x}.${sign('RSA-SHA256', Buffer.from(x), privateKey).toString('base64url')}` }
  const ok = (t) => verifyIdToken(t, keys, 'client', 1500)
  assert.equal(ok(make()).email, 'a@x.in')
  for (const bad of [{ aud: 'other' }, { exp: 1000 }, { iss: 'evil' }, { email_verified: false }, { iat: 9000 }]) assert.equal(ok(make(bad)), null)
  assert.equal(ok(make({}, { alg: 'none', kid: 'k' })), null)
  assert.equal(ok(make().slice(0, -6) + 'AAAAAA'), null)
  assert.equal(verifyIdToken(make(), keys, '', 1500), null)
})

test('health needs no sign-in; production without Google sign-in refuses to start', async () => {
  assert.equal((await fetch('http://127.0.0.1:5599/vidya-api/health')).status, 200)
  const { spawnSync } = await import('node:child_process')
  const r = spawnSync(process.execPath, ['-e', "process.env.NODE_ENV='production';process.env.GOOGLE_CLIENT_ID='';process.env.VIDYA_PORT='5598';import('./server/vidya-gateway.mjs').then(m=>m.start())"], { encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production', GOOGLE_CLIENT_ID: '' } })
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /GOOGLE_CLIENT_ID is required in production/)
})

test('needs sign-in; a forged or expired cookie is refused', async () => {
  add('v1', 'v1@x.in')
  assert.equal((await call('/me')).status, 401)
  assert.equal((await call('/me', `${cookieFor('v1')}x`)).status, 401)
  assert.equal((await call('/me', cookieFor('v1', 5))).status, 401)
  assert.equal((await call('/me', 'v1')).status, 200)
})

test('one Tutor sign-in is reused, and renewed once when it ends', async () => {
  add('v2', 'v2@x.in')
  const before = links
  await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(() => call('/m/education.tutor/a', 'v2')))
  assert.equal(links, before)
  valid = 'tok-2'
  assert.equal((await call('/me', 'v2')).status, 200)
  assert.equal(links, before + 1)
  assert.ok(seen.every((l) => !l.includes('vidya_s')), 'visitor cookie never reaches the API')
})

test('only Tutor routes are reachable', async () => {
  for (const p of ['/auth/magic-link', '/auth/verify', '/members', '/admin/ai/connections', '/m/other/x', '/m/education.tutor/%2e%2e/%2e%2e/members', '/m/education.tutor/..%2f..%2fmembers']) assert.equal((await call(p, 'v1')).status, 404, p)
  const n = seen.length
  assert.equal((await call('/m/education.tutor/../../members', 'v1')).status, 404)
  assert.equal(seen.length, n)
})

test('limits: total, class only, owner unlimited, cross-site refused', async () => {
  add('done', 'd@x.in', 300); add('taught', 't@x.in', 130, 120); add('boss', 'boss@x.in', 99999, 99999)
  const code = async (r) => (await r.json()).error?.code
  assert.equal(await code(await call('/me', 'done')), 'time_up')
  assert.equal(await code(await call('/m/education.tutor/studio/books/1/live/script', 'taught', 'POST', '{}')), 'class_time_up')
  assert.equal((await call('/m/education.tutor/studio/books', 'taught')).status, 200)
  assert.equal((await call('/m/education.tutor/studio/books/1/live/script', 'boss', 'POST', '{}')).status, 200)
  assert.equal((await call('/m/education.tutor/x', 'taught', 'DELETE')).status, 403)
  assert.equal((await call('/m/education.tutor/x', 'boss', 'DELETE')).status, 200)
  assert.deepEqual(await (await call('/session/beat', 'boss', 'POST', '{"teaching":true}')).json(), { left: null, teachLeft: null })
  assert.equal((await fetch('http://127.0.0.1:5599/vidya-api/session/beat', { method: 'POST', body: '{}', headers: { cookie: cookieFor('boss'), origin: 'https://evil.example' } })).status, 403)
  assert.equal((await call('/session/google', null, 'POST', '{"credential":"a.b.c"}')).status, 401)
})
