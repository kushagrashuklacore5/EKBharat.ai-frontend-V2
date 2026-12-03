/**
 * Vidya gateway: the only door from the website to the Tutor API.
 *  - visitors sign in with Google (the ID token is verified here against Google's keys);
 *  - each visitor gets VIDYA_LIMIT_SECONDS in total, of which at most VIDYA_CLASS_SECONDS in the live class;
 *    accounts in VIDYA_OWNER_EMAILS have no limit. Time is counted and enforced here, never in the browser;
 *  - one Tutor sign-in is kept and reused, so the API's sign-in-link limit is not touched by page visits;
 *  - only the Tutor's own routes are reachable: sign-in, member and admin routes of the API are not forwarded.
 * Config: server/vidya.env (see server/README.md). Runs inside `vite dev`, or alone: node server/vidya-gateway.mjs
 */
import http from 'node:http'
import { createHmac, createPublicKey, randomBytes, timingSafeEqual, verify } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { DatabaseSync } from 'node:sqlite'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
// settings: the process environment, else the repository's .env (only the gateway's own keys are read from it)
const OWN = /^(VIDYA_|GOOGLE_CLIENT_ID$|TUTOR_API_URL$|TUTOR_TENANT$|TUTOR_LEARNER$|TUTOR_SESSION_TOKEN$|NODE_ENV$)/
for (const file of [join(here, '..', '.env'), join(here, 'vidya.env')]) {
  try { for (const [k, v] of Object.entries(parseEnv(readFileSync(file, 'utf8')))) if (OWN.test(k) && process.env[k] === undefined) process.env[k] = v } catch { /* no file */ }
}
const env = process.env
const CFG = {
  port: Number(env.VIDYA_PORT ?? 5510),
  host: env.VIDYA_HOST ?? '127.0.0.1',
  /** production: a session issued by `cli.ts session:issue` (there are no sign-in links outside development) */
  token: env.TUTOR_SESSION_TOKEN ?? '',
  api: env.TUTOR_API_URL ?? 'http://127.0.0.1:8081',
  clientId: env.GOOGLE_CLIENT_ID ?? '',
  owners: new Set((env.VIDYA_OWNER_EMAILS ?? '').toLowerCase().split(/[,\s]+/).filter(Boolean)),
  total: Number(env.VIDYA_LIMIT_SECONDS ?? 300),
  teach: Number(env.VIDYA_CLASS_SECONDS ?? 120),
  speech: Number(env.VIDYA_SPEECH_LIMIT ?? 80),
  tenant: env.TUTOR_TENANT ?? 'demo-univ',
  learner: env.TUTOR_LEARNER ?? 'demo.visitor@demo.test',
  origins: new Set((env.VIDYA_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173').split(',')),
  prod: env.NODE_ENV === 'production',
}
const COOKIE = 'vidya_s'
const DAY = 86_400
const MAX_BODY = 30 * 1024 * 1024

/* ── time meter (pure, tested in vidya-gateway.test.mjs) ── */
const GAP = 30
const STALE = 10
/** Charge the time since the last sign of activity. After a pause longer than GAP a return costs STALE, so leaving is
 *  cheap but skipping the heartbeats never makes requests free. Class time runs only between teaching signs. */
export function charge(u, now, teaching) {
  const gap = u.last ? Math.max(0, now - u.last) : 0
  const t = teaching && u.lastTeach ? Math.max(0, now - u.lastTeach) : 0
  return { used: u.used + (gap > GAP ? STALE : gap), taught: u.taught + (t > GAP ? 0 : t), last: now, lastTeach: teaching ? now : u.lastTeach }
}
export const remaining = (u, total, teach) => {
  const left = Math.max(0, total - u.used)
  return { left: Math.ceil(left), teachLeft: Math.ceil(Math.max(0, Math.min(left, teach - u.taught))) }
}

/* ── Google ID token ── */
let jwks = { at: 0, keys: [] }
async function googleKeys(kid) {
  if (Date.now() - jwks.at > 3_600_000 || (!jwks.keys.some((k) => k.kid === kid) && Date.now() - jwks.at > 60_000)) {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/certs', { signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error('google keys unavailable')
    jwks = { at: Date.now(), keys: (await r.json()).keys }
  }
  return jwks.keys
}
export function verifyIdToken(token, keys, audience, now = Date.now() / 1000) {
  const [h, p, s, extra] = String(token).split('.')
  if (!h || !p || !s || extra !== undefined) return null
  let head, body
  try { head = JSON.parse(Buffer.from(h, 'base64url')); body = JSON.parse(Buffer.from(p, 'base64url')) } catch { return null }
  const jwk = keys.find((k) => k.kid === head.kid && k.kty === 'RSA')
  if (head.alg !== 'RS256' || !jwk) return null
  if (!verify('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(s, 'base64url'))) return null
  const iss = body.iss === 'https://accounts.google.com' || body.iss === 'accounts.google.com'
  if (!iss || !audience || body.aud !== audience || !(body.exp > now - 30) || !(body.iat < now + 300)) return null
  if (!body.sub || !body.email || body.email_verified !== true) return null
  return { sub: String(body.sub), email: String(body.email).toLowerCase(), name: String(body.name ?? '') }
}

export function start() {
  mkdirSync(join(here, '.data'), { recursive: true })
  if (CFG.prod && !CFG.clientId) throw new Error('GOOGLE_CLIENT_ID is required in production')
  const db = new DatabaseSync(env.VIDYA_DB ?? join(here, '.data', 'vidya.sqlite'))
  db.exec(`create table if not exists visitor (sub text primary key, email text not null, name text not null, used real not null default 0, taught real not null default 0, last real not null default 0, last_teach real not null default 0, speech int not null default 0, first_seen text not null default current_timestamp);
    create table if not exists meta (k text primary key, v text not null);`)
  const meta = {
    get: (k) => db.prepare('select v from meta where k = ?').get(k)?.v,
    set: (k, v) => db.prepare('insert into meta (k, v) values (?, ?) on conflict (k) do update set v = excluded.v').run(k, v),
  }
  if (!meta.get('secret')) meta.set('secret', randomBytes(32).toString('base64url'))
  const secret = meta.get('secret')
  const sign = (x) => createHmac('sha256', secret).update(x).digest('base64url')

  /* ── visitor session ── */
  const makeCookie = (sub) => { const x = `${Buffer.from(sub).toString('base64url')}.${Math.floor(Date.now() / 1000) + 7 * DAY}`; return `${x}.${sign(x)}` }
  const visitor = (req) => {
    const raw = /(?:^|;\s*)vidya_s=([^;]+)/.exec(req.headers.cookie ?? '')?.[1]
    const [a, exp, sig] = (raw ?? '').split('.')
    if (sig) {
      const want = Buffer.from(sign(`${a}.${exp}`)), got = Buffer.from(sig)
      if (want.length === got.length && timingSafeEqual(want, got) && Number(exp) > Date.now() / 1000) {
        const v = db.prepare('select * from visitor where sub = ?').get(Buffer.from(a, 'base64url').toString())
        if (v) return { ...v, owner: CFG.owners.has(v.email) }
      }
    }
    // Google sign-in not configured yet: the developer's own machine still works, and only there
    if (!CFG.clientId && !CFG.prod && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) return { sub: 'local', email: '', name: 'Local owner', owner: true, local: true, used: 0, taught: 0 }
    return null
  }
  const meter = (v, teaching) => {
    if (v.owner) return { left: null, teachLeft: null }
    const row = db.prepare('select used, taught, last, last_teach as lastTeach from visitor where sub = ?').get(v.sub)
    const n = charge(row, Date.now() / 1000, teaching)
    db.prepare('update visitor set used = ?, taught = ?, last = ?, last_teach = ? where sub = ?').run(n.used, n.taught, n.last, n.lastTeach, v.sub)
    return remaining(n, CFG.total, CFG.teach)
  }
  const stateOf = (v) => ({
    signedIn: !!v, clientId: CFG.clientId, limits: { total: CFG.total, teach: CFG.teach },
    ...(v ? { name: v.name, email: v.email, owner: v.owner, local: !!v.local, ...(v.owner ? { left: null, teachLeft: null } : remaining(v, CFG.total, CFG.teach)) } : {}),
  })

  /* ── the one Tutor sign-in ── */
  let pending = null
  const signIn = () => (pending ??= (async () => {
    if (CFG.token) {
      if (meta.get('token') === CFG.token) throw Object.assign(new Error('session rejected'), { code: 'tutor_signin', msg: 'Vidya is not available right now. Please try again later.' })
      meta.set('token', CFG.token)
      return CFG.token
    }
    if (CFG.prod) throw Object.assign(new Error('TUTOR_SESSION_TOKEN missing'), { code: 'tutor_signin', msg: 'Vidya is not available right now. Please try again later.' })
    const post = (p, b) => fetch(CFG.api + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(15_000) })
    const link = (await (await post('/api/auth/magic-link', { tenantSlug: CFG.tenant, email: CFG.learner })).json()).devLink
    const magic = /#token=([A-Za-z0-9_-]+)/.exec(link ?? '')?.[1]
    if (!magic) throw Object.assign(new Error('no link'), { code: 'tutor_signin', msg: 'The Tutor is getting ready. Please try again in a few minutes.' })
    const s = await (await post('/api/auth/verify', { token: magic, ageAttestation: 'adult' })).json()
    if (!s.sessionToken) throw Object.assign(new Error('verify failed'), { code: 'tutor_signin', msg: 'The Tutor could not start. Please try again.' })
    meta.set('token', s.sessionToken)
    return s.sessionToken
  })().finally(() => { pending = null }))

  const json = (res, status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers }); res.end(body === undefined ? '' : JSON.stringify(body)) }
  const fail = (res, status, code, message) => json(res, status, { error: { code, message } })
  const read = async (req) => {
    const parts = []
    let n = 0
    for await (const c of req) { n += c.length; if (n > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 }); parts.push(c) }
    return Buffer.concat(parts)
  }
  const cookie = (value, age) => `${COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/vidya-api; Max-Age=${age}${CFG.prod ? '; Secure' : ''}`

  async function forward(req, res, path, search, body) {
    const ctl = new AbortController()
    res.on('close', () => ctl.abort())
    const call = (token) => fetch(CFG.api + path + search, {
      method: req.method, signal: ctl.signal, body: body.length ? body : undefined,
      headers: { authorization: `Bearer ${token}`, ...Object.fromEntries(['content-type', 'accept'].filter((h) => req.headers[h]).map((h) => [h, req.headers[h]])) },
    })
    let r = await call(CFG.token || meta.get('token') || await signIn())
    if (r.status === 401) { await r.body?.cancel(); r = await call(await signIn()) }
    res.writeHead(r.status, { 'content-type': r.headers.get('content-type') ?? 'application/json', 'cache-control': 'no-store' })
    if (r.body) for await (const chunk of r.body) res.write(chunk)
    res.end()
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://x')
    // resolve "..", encoded or not, before deciding what may be forwarded
    if (/%2e|%2f|%5c|\\/i.test(url.pathname) || !url.pathname.startsWith('/vidya-api/')) return fail(res, 404, 'not_found', 'Not found')
    const path = url.pathname.slice('/vidya-api'.length)
    if (req.method !== 'GET' && !CFG.origins.has(req.headers.origin ?? '')) return fail(res, 403, 'origin', 'Cross-site request rejected')

    if (path === '/health' && req.method === 'GET') return json(res, 200, { status: 'ok' })
    if (path === '/session' && req.method === 'GET') return json(res, 200, stateOf(visitor(req)))
    if (path === '/session/google' && req.method === 'POST') {
      const { credential } = JSON.parse((await read(req)).toString() || '{}')
      const kid = (() => { try { return JSON.parse(Buffer.from(String(credential).split('.')[0], 'base64url')).kid } catch { return null } })()
      const g = verifyIdToken(credential, await googleKeys(kid), CFG.clientId)
      if (!g) return fail(res, 401, 'google_invalid', 'Google sign-in could not be verified. Please try again.')
      db.prepare('insert into visitor (sub, email, name) values (?, ?, ?) on conflict (sub) do update set email = excluded.email, name = excluded.name').run(g.sub, g.email, g.name)
      const v = db.prepare('select * from visitor where sub = ?').get(g.sub)
      return json(res, 200, stateOf({ ...v, owner: CFG.owners.has(v.email) }), { 'set-cookie': cookie(makeCookie(g.sub), 7 * DAY) })
    }
    if (path === '/session/logout' && req.method === 'POST') return json(res, 204, undefined, { 'set-cookie': cookie('', 0) })

    const v = visitor(req)
    if (!v) return fail(res, 401, 'sign_in', 'Please sign in with Google to continue.')
    if (path === '/session/beat' && req.method === 'POST') {
      const { teaching } = JSON.parse((await read(req)).toString() || '{}')
      return json(res, 200, meter(v, !!teaching))
    }
    if (path === '/auth/logout' && req.method === 'POST') return json(res, 204) // the app's Exit: the shared Tutor sign-in stays
    if (path !== '/me' && !path.startsWith('/m/education.tutor/')) return fail(res, 404, 'not_found', 'Not found')

    const live = /\/live\//.test(path)
    const speech = /\/live\/speech/.test(path)
    const m = meter(v, speech)
    if (m.left === 0) return fail(res, 403, 'time_up', 'Your free time with Vidya is over.')
    if (live && m.teachLeft === 0) return fail(res, 403, 'class_time_up', 'Your free live-class time is over. You can still use the rest of the Tutor.')
    if (speech && !v.owner) {
      // audio can be fetched ahead of time, so the number of spoken lines is capped as well
      if (v.speech >= CFG.speech) return fail(res, 403, 'class_time_up', 'Your free live-class time is over.')
      db.prepare('update visitor set speech = speech + 1 where sub = ?').run(v.sub)
    }
    if (req.method === 'DELETE' && !v.owner) return fail(res, 403, 'owner_only', 'Reset is not available in the visitor preview.')
    await forward(req, res, `/api${path}`, url.search, await read(req))
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      if (res.headersSent) return res.destroy()
      if (e.name === 'AbortError') return res.destroy()
      if (e.code === 'tutor_signin') return fail(res, 503, 'ai_starting', e.msg)
      if (e.status) return fail(res, e.status, 'too_large', 'That file is too large.')
      console.error('[vidya]', e.message)
      fail(res, 502, 'tutor_down', 'The Tutor service is not reachable right now.')
    })
  })
  server.on('error', (e) => { if (e.code !== 'EADDRINUSE') console.error('[vidya]', e.message) })
  server.listen(CFG.port, CFG.host, () => console.log(`[vidya] gateway on ${CFG.port} · google ${CFG.clientId ? 'on' : 'NOT SET (local owner mode)'} · limit ${CFG.total}s, class ${CFG.teach}s`))
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) start()
