/**
 * Starts the whole platform for development:   npm run dev
 *   database (platform/.data/pg) → migrations → maths solver → Tutor API → worker → Vidya app build →
 *   website with the Vidya gateway (Vite) → contact server (optional: needs SMTP settings)
 * Each service's log is prefixed with its name. Ctrl+C stops every service and the database.
 * Run `npm run setup` once first. DEV_KEEP_DB=1 leaves the database running on exit.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseEnv } from 'node:util'

const root = resolve(import.meta.dirname, '..')
const platform = join(root, 'platform')
const envFile = join(root, '.env')
if (!existsSync(envFile)) { console.error('No .env yet: run  npm run setup  first.'); process.exit(1) }
const fileEnv = parseEnv(readFileSync(envFile, 'utf8'))
const env = { ...process.env, ...fileEnv, FORCE_COLOR: '1' }
const API_PORT = Number(env.PORT ?? 8081)
const SOLVER_PORT = Number(env.MATH_SOLVER_PORT ?? 8091)
const WORKER_HEALTH = Number(env.WORKER_HEALTH_PORT ?? 8082)
env.MATH_SOLVER_URL ??= `http://127.0.0.1:${SOLVER_PORT}`

const COLORS = [36, 33, 35, 32, 34, 91, 96]
const children = []
let stopping = false
const tag = (name, i) => `\x1b[${COLORS[i % COLORS.length]}m${name.padEnd(7)}\x1b[0m│`
const log = (m) => console.log(`${tag('dev', 6)} ${m}`)

function start(name, args, opts = {}) {
  const i = children.length
  const child = spawn(process.execPath, args, { cwd: opts.cwd ?? platform, env: { ...env, ...opts.env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  const pipe = (stream, out) => {
    let buf = ''
    stream.on('data', (d) => { buf += d; const lines = buf.split(/\r?\n/); buf = lines.pop(); for (const l of lines) if (l.trim()) out.write(`${tag(name, i)} ${l}\n`) })
  }
  pipe(child.stdout, process.stdout); pipe(child.stderr, process.stderr)
  child.on('exit', (code) => {
    if (stopping) return
    if (opts.optional) { log(`${name} stopped (exit ${code}); the rest keeps running`); return }
    log(`${name} stopped (exit ${code}); stopping everything`); void shutdown(1)
  })
  children.push({ name, child })
  return child
}
const run = (label, args) => {
  const r = spawnSync(process.execPath, args, { cwd: platform, env, stdio: 'inherit' })
  if (r.status !== 0) { log(`${label} failed`); process.exit(1) }
}
async function healthy(name, url, ms = 60_000) {
  const until = Date.now() + ms
  while (Date.now() < until) {
    try { if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).status < 500) { log(`${name} ready  ${url}`); return } } catch { /* starting */ }
    await new Promise((r) => setTimeout(r, 500))
  }
  log(`${name} did not become ready at ${url}`)
  await shutdown(1)
}
async function shutdown(code = 0) {
  if (stopping) return
  stopping = true
  log('stopping…')
  for (const { child } of children.reverse()) if (child.exitCode === null) child.kill('SIGTERM')
  await Promise.race([Promise.all(children.map(({ child }) => (child.exitCode === null ? new Promise((r) => child.once('exit', r)) : null))), new Promise((r) => setTimeout(r, 8000))])
  for (const { child } of children) if (child.exitCode === null) child.kill('SIGKILL')
  if (!env.DEV_KEEP_DB) spawnSync(process.execPath, ['tooling/dev-db.ts', 'down'], { cwd: platform, env, stdio: 'ignore' })
  log('stopped')
  process.exit(code)
}
process.on('SIGINT', () => void shutdown(0))
process.on('SIGTERM', () => void shutdown(0))

log('database'); run('database', ['tooling/dev-db.ts', 'up'])
log('migrations'); run('migrations', ['apps/api/src/cli.ts', 'migrate'])
if (existsSync(join(platform, 'services', 'math-solver', '.venv'))) {
  start('solver', ['tooling/math-solver.ts'], { env: { MATH_SOLVER_PORT: String(SOLVER_PORT) } })
  await healthy('solver', `${env.MATH_SOLVER_URL}/health`)
} else log('maths solver not installed (npm run setup): numeric answers will not be machine-checked')
start('api', ['apps/api/src/main.ts'], { env: { PORT: String(API_PORT) } })
start('worker', ['apps/worker/src/main.ts'], { env: { WORKER_HEALTH_PORT: String(WORKER_HEALTH) } })
await healthy('api', `http://127.0.0.1:${API_PORT}/health`)
await healthy('worker', `http://127.0.0.1:${WORKER_HEALTH}/health`)
log('building the Vidya app'); spawnSync(process.execPath, ['tools/vidya-tutor/build.mjs'], { cwd: root, env, stdio: 'ignore' })
start('web', [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', '5173', '--strictPort'], { cwd: root, env: { TUTOR_API_URL: `http://127.0.0.1:${API_PORT}` } })
start('contact', ['server/server.js'], { cwd: root, optional: true, env: { PORT: env.CONTACT_PORT ?? '5501' } })
await healthy('website', 'http://localhost:5173/')
await healthy('gateway', 'http://localhost:5173/vidya-api/health')
log('\x1b[1mready: http://localhost:5173  ·  Vidya: http://localhost:5173/ai-tutor-agent\x1b[0m   (Ctrl+C stops everything)')
