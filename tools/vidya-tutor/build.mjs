/**
 * Builds the real Tutor demo (apps/tutor-demo of the platform repo) into public/vidya-tutor.
 *   node tools/vidya-tutor/build.mjs            (TUTOR_REPO=path if it is not ../ekbharat-platform)
 * The platform repo is only read. These are adapted at build time, and the build stops if the code they
 * expect has changed: API paths go through the site's /vidya-api proxy, assets load from /vidya-tutor/, sign-in is left to the site's gateway, the app's own logo is left out, and a
 * topic typed on the site (sessionStorage "ebtd.start") is handed to the Tutor as the learner's first message.
 */
import { copyFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const site = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const repo = resolve(process.env.TUTOR_REPO ?? join(site, '../ekbharat-platform'))
const app = join(repo, 'apps/tutor-demo')
const out = join(site, 'public/vidya-tutor')
const req = createRequire(join(app, 'package.json'))
const load = async (name) => import(pathToFileURL(req.resolve(name)).href)
const { build } = await load('vite')
const react = (await load('@vitejs/plugin-react')).default

const READ = `(() => { try { return JSON.parse(sessionStorage.getItem('ebtd.start') || 'null') } catch { return null } })()`
const EDITS = {
  'src/lib/client.ts': [
    ["'/api/", "'/vidya-api/"],
    // the site's gateway (server/vidya-gateway.mjs) checks the visitor and holds the Tutor sign-in; the app only carries a placeholder
    ["credentials: 'omit'", "credentials: 'same-origin'"],
    ['export async function startSession(): Promise<void> {\n', "export async function startSession(): Promise<void> {\n  setSession({ token: 'site', expiresAt: Date.now() + DEMO.sessionMinutes * 60_000 })\n  const site = await get<{ email?: string }>('/vidya-api/me')\n  if (isDemoIdentity(site.email)) return\n"],
    ["const ENDED = 'Your demo session has ended. Start a new one to continue.'", "const ENDED = 'Please sign in on the page to continue.'"],
  ],
  'src/components/DocumentStudio.tsx': [["'/samples/", "'/vidya-tutor/samples/"]],
  'src/lib/useTutor.ts': [["useState<Language>('en')", `useState<Language>((${READ})?.language ?? 'en')`]],
  'src/App.tsx': [["import { useCallback, useState }", 'import { useCallback, useEffect, useState }'], ['  const exit = useCallback', `  useEffect(() => { if (${READ}) void enter() }, [enter])\n  const exit = useCallback`]],
  // the page around the app already carries the Ek Bharat.AI logo
  'src/components/Launch.tsx': [['<span className="td-brand"><i aria-hidden>ए</i>Ek Bharat<b>.AI</b></span>', '']],
  'src/components/BookStage.tsx': [['<small>Ek Bharat.AI</small>', ''], ['<i aria-hidden>ए</i>', '']],
  'src/components/Workspace.tsx': [
    ['<span className="td-brand"><i aria-hidden>ए</i>Ek Bharat<b>.AI</b></span>', ''],
    ['useState(false) // phones and tablets', `useState(() => !!${READ}) // phones and tablets`],
    ['  const tutor = useTutor(open, onExpired)\n', `  const tutor = useTutor(open, onExpired)\n  useEffect(() => {\n    const start = ${READ}\n    if (!start?.message || !tutor.view || tutor.busy) return\n    sessionStorage.removeItem('ebtd.start')\n    void tutor.send(start.message)\n  }, [tutor])\n`],
  ],
}
const done = new Set()
const adapt = {
  name: 'ekbharat-site', enforce: 'pre',
  transform(code, id) {
    const file = id.replaceAll('\\', '/').split('?')[0]
    const key = Object.keys(EDITS).find((k) => file.endsWith(`apps/tutor-demo/${k}`))
    if (!key) return null
    let s = code.replaceAll('\r\n', '\n')
    for (const [from, to] of EDITS[key]) {
      if (!s.includes(from)) throw new Error(`${key} changed: expected ${from}`)
      s = s.replaceAll(from, to)
    }
    done.add(key)
    return s
  },
  closeBundle() {
    const left = Object.keys(EDITS).filter((k) => !done.has(k))
    if (left.length) throw new Error(`not built: ${left.join(', ')}`)
  },
}
await build({ configFile: false, root: app, base: '/vidya-tutor/', plugins: [adapt, react()], build: { target: 'es2022', sourcemap: false, outDir: out, emptyOutDir: true } })
// the cleaned cut-out (no background between the legs)
copyFileSync(join(site, 'public/vidya2d/body.png'), join(out, 'vidya2d/body.png'))
console.log('built', out)
