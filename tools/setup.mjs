/**
 * One-time (and safe to repeat) setup of a development machine:   npm run setup
 *  1. checks Node 24, Python 3 and PostgreSQL 17
 *  2. creates .env from .env.example (with a fresh PLATFORM_MASTER_KEY) when there is none
 *  3. starts the local database (platform/.data/pg; created on the first run) and applies migrations
 *  4. installs the maths solver's Python environment
 *  5. on an empty database: seeds the demo tenant and the Vidya learner, and sets up the AI connection
 * It never resets, drops or overwrites existing data.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseEnv } from 'node:util'

const root = resolve(import.meta.dirname, '..')
const platform = join(root, 'platform')
const say = (m) => console.log(`\x1b[36m[setup]\x1b[0m ${m}`)
const fail = (m) => { console.error(`\x1b[31m[setup]\x1b[0m ${m}`); process.exit(1) }

// 1. tools
if (Number(process.versions.node.split('.')[0]) < 24) fail(`Node 24 or newer is required (found ${process.version})`)
const python = ['python', 'python3', 'py'].find((p) => spawnSync(p, ['--version'], { stdio: 'ignore' }).status === 0)
if (!python) fail('Python 3.10+ is required for the maths solver')
const pgBin = process.env.PG_BIN ?? (process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/17/bin' : '/usr/lib/postgresql/17/bin')
if (!existsSync(join(pgBin, process.platform === 'win32' ? 'pg_ctl.exe' : 'pg_ctl'))) fail(`PostgreSQL 17 (with pgvector) was not found in ${pgBin}; install it or set PG_BIN`)
say(`Node ${process.version}, ${python}, PostgreSQL in ${pgBin}`)

// 2. .env
const envFile = join(root, '.env')
if (!existsSync(envFile)) {
  const key = randomBytes(32).toString('base64')
  // a database on another port (PGPORT) gets matching connection URLs
  const port = process.env.PGPORT ?? '54329'
  writeFileSync(envFile, readFileSync(join(root, '.env.example'), 'utf8').replace(/^PLATFORM_MASTER_KEY=.*$/m, `PLATFORM_MASTER_KEY=${key}`).replaceAll('127.0.0.1:54329/', `127.0.0.1:${port}/`))
  say('created .env from .env.example (add your GROQ_API_KEY and other keys there)')
}
const env = { ...process.env, ...parseEnv(readFileSync(envFile, 'utf8')), PG_BIN: pgBin }
if (!env.PLATFORM_MASTER_KEY) fail('PLATFORM_MASTER_KEY is empty in .env')

const node = (args, opts = {}) => {
  const r = spawnSync(process.execPath, args, { cwd: platform, env, stdio: 'inherit', ...opts })
  if (r.status !== 0) fail(`failed: node ${args.join(' ')}`)
}
const query = (sql) => execFileSync(process.execPath, ['-e', `const pg=require('pg');const c=new pg.Client({connectionString:process.env.SYSTEM_DATABASE_URL});c.connect().then(()=>c.query(${JSON.stringify(sql)})).then(r=>{console.log(JSON.stringify(r.rows));return c.end()},e=>{console.error(e.message);process.exit(1)})`], { cwd: platform, env, encoding: 'utf8' })

// 3. database + migrations
node(['tooling/dev-db.ts', 'up'])
// a new cluster has no application database yet (the name and owner come from DATABASE_URL)
{
  const url = new URL(env.DATABASE_URL)
  const name = url.pathname.slice(1)
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) fail(`unexpected database name in DATABASE_URL: ${name}`)
  url.pathname = '/postgres'
  execFileSync(process.execPath, ['-e', `const pg=require('pg');(async()=>{const c=new pg.Client({connectionString:process.argv[1]});await c.connect();if(!(await c.query('select 1 from pg_database where datname=$1',[process.argv[2]])).rowCount){await c.query('create database '+process.argv[2]);console.log('created database '+process.argv[2])}await c.end()})().catch(e=>{console.error(e.message);process.exit(1)})`, url.toString(), name], { cwd: platform, stdio: 'inherit' })
}
node(['apps/api/src/cli.ts', 'migrate'])

// 4. maths solver
const venv = join(platform, 'services', 'math-solver', '.venv')
if (!existsSync(venv)) {
  say('installing the maths solver (Python virtual environment)')
  const r = spawnSync(python, ['setup_env.py'], { cwd: join(platform, 'services', 'math-solver'), stdio: 'inherit' })
  if (r.status !== 0) fail('the maths solver could not be installed')
}

// 5. first run only: demo tenant, Vidya's learner, AI routing
const tenants = JSON.parse(query("select count(*)::int n from platform.tenants where slug = 'demo-univ'"))[0].n
if (!tenants) {
  say('empty database: seeding the demo tenant')
  node(['tooling/demo/seed.ts'])
}
node(['tooling/setup-ai.ts'])
say('done. Start everything with: npm run dev')
