import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ArrowRight, LogOut, Maximize2, Presentation, RefreshCw, Timer } from 'lucide-react'
import { VidyaStudio } from './VidyaStudio'
import './vidya.css'
import './studio.css'
import './live.css'

/** The real Tutor app, built unchanged from the platform repo by tools/vidya-tutor/build.mjs. */
const APP = `${import.meta.env.BASE_URL}vidya-tutor/index.html`
const API = '/vidya-api/session'
const START = 'ebtd.start'
const BEAT = 5
export type TutorLang = 'en' | 'hinglish' | 'hi'

/** hand a topic typed on the site to the Tutor: it becomes the learner's first message */
export function handTopic(text: string, language: TutorLang) {
  const t = text.trim()
  // a bare topic ("Organic Chemistry") reads as a goal; a full sentence is passed on as written
  const message = t.split(/\s+/).length <= 4 && !/[?.!।]$/.test(t) ? `I want to learn ${t}.` : t
  try { sessionStorage.setItem(START, JSON.stringify({ message, language })) } catch { /* private mode: the Tutor opens without it */ }
}

interface Session {
  signedIn: boolean
  clientId: string
  limits: { total: number; teach: number }
  name?: string
  email?: string
  owner?: boolean
  local?: boolean
  left?: number | null
  teachLeft?: number | null
}
interface Left { left: number | null; teachLeft: number | null }
const post = (path: string, body: unknown = {}) => fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

interface Gsi { accounts: { id: { initialize(o: { client_id: string; callback(r: { credential: string }): void }): void; renderButton(el: HTMLElement, o: Record<string, unknown>): void; disableAutoSelect(): void } } }
const gsi = () => (window as unknown as { google?: Gsi }).google
let gsiReady: Promise<Gsi> | null = null
const loadGsi = () => (gsiReady ??= new Promise<Gsi>((ok, no) => {
  const s = document.createElement('script')
  s.src = 'https://accounts.google.com/gsi/client'
  s.async = true
  s.onload = () => { const g = gsi(); if (g) ok(g); else no(new Error('gsi')) }
  s.onerror = () => { gsiReady = null; no(new Error('gsi')) }
  document.head.append(s)
}))

function SignIn({ session, onDone }: { session: Session; onDone: (s: Session) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone }, [onDone])
  useEffect(() => {
    if (!session.clientId) return
    let live = true
    loadGsi().then((g) => {
      if (!live || !box.current) return
      g.accounts.id.initialize({ client_id: session.clientId, callback: (r) => {
        setError('')
        void post('/google', { credential: r.credential }).then(async (x) => {
          if (x.ok) done.current(await x.json() as Session)
          else setError('Google sign-in could not be verified. Please try again.')
        }, () => setError('The sign-in service is not reachable.'))
      } })
      g.accounts.id.renderButton(box.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: 280 })
    }, () => { if (live) setError('Google sign-in could not load. Check your connection or ad blocker.') })
    return () => { live = false }
  }, [session.clientId])
  return (
    <div className="vlive-gate">
      <h3>Learn with Vidya</h3>
      <p>Sign in to get {Math.round(session.limits.total / 60)} free minutes with the live Tutor, including up to {Math.round(session.limits.teach / 60)} minutes of her teaching class.</p>
      {session.clientId ? <div ref={box} className="vlive-google" /> : <p className="vlive-err">Google sign-in is not set up on this server yet.</p>}
      {error ? <p className="vlive-err" role="alert">{error}</p> : null}
    </div>
  )
}

export function VidyaLive({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<'checking' | 'up' | 'down'>('checking')
  const [session, setSession] = useState<Session | null>(null)
  const [left, setLeft] = useState<Left>({ left: null, teachLeft: null })
  const [teaching, setTeaching] = useState(false)
  const [toast, setToast] = useState('')
  const [visit, setVisit] = useState(0)
  const frame = useRef<HTMLIFrameElement>(null)
  const box = useRef<HTMLDivElement>(null)

  const take = useCallback((s: Session) => { setSession(s); setLeft({ left: s.left ?? null, teachLeft: s.teachLeft ?? null }) }, [])
  useEffect(() => {
    let live = true
    const get = (u: string) => fetch(u, { signal: AbortSignal.timeout(8000) })
    Promise.all([get(API).then((r) => (r.ok ? r.json() as Promise<Session> : Promise.reject(new Error('gateway')))), get(APP).then((r) => r.text())]).then(([s, page]) => {
      if (!live) return
      // the site's own index.html here means the Tutor app has not been built
      if (!page.includes('/vidya-tutor/assets/')) { setStatus('down'); return }
      take(s); setStatus('up')
    }, () => { if (live) setStatus('down') })
    return () => { live = false }
  }, [visit, take])

  // a topic sent from the form on this page reopens the app with it
  useEffect(() => {
    const on = () => { frame.current?.contentWindow?.location.reload() }
    window.addEventListener(START, on)
    return () => window.removeEventListener(START, on)
  }, [])

  const limited = !!session?.signedIn && !session.owner
  const over = limited && left.left === 0
  // the server counts the time; this reports presence and shows the clock
  useEffect(() => {
    if (!limited || over || status !== 'up') return
    let n = 0
    const t = window.setInterval(() => {
      const doc = frame.current?.contentDocument
      const inApp = !!doc?.querySelector('.td-shell')
      const inClass = !!doc?.querySelector('.td-live')
      setTeaching(inClass)
      if (!inApp || document.hidden) return
      setLeft((l) => ({ left: Math.max(0, (l.left ?? 0) - 1), teachLeft: inClass ? Math.max(0, (l.teachLeft ?? 0) - 1) : Math.min(l.teachLeft ?? 0, Math.max(0, (l.left ?? 0) - 1)) }))
      if (n++ % BEAT === 0) void post('/beat', { teaching: inClass }).then(async (r) => { if (r.ok) setLeft(await r.json() as Left); else if (r.status === 401) setVisit((v) => v + 1) }, () => undefined)
    }, 1000)
    return () => window.clearInterval(t)
  }, [limited, over, status])
  // class time used up: leave the class, keep the rest of the Tutor
  useEffect(() => {
    if (!limited || !teaching || left.teachLeft !== 0) return
    frame.current?.contentDocument?.querySelector<HTMLButtonElement>('.td-live-top .td-ghost')?.click()
    setToast(`Your ${Math.round((session?.limits.teach ?? 120) / 60)}-minute class preview is complete. You can still use the rest of the Tutor.`)
  }, [limited, teaching, left.teachLeft, session?.limits.teach])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 9000)
    return () => window.clearTimeout(t)
  }, [toast])

  const signOut = async () => {
    gsi()?.accounts.id.disableAutoSelect()
    await post('/logout').catch(() => undefined)
    try { localStorage.removeItem('ebtd.session'); sessionStorage.removeItem('ebtd.session') } catch { /* private mode */ }
    setVisit((v) => v + 1)
  }

  if (status === 'down') return (
    <div className="vlive-down">
      <div className="vlive-notice" role="status">
        <p><b>The live Tutor is not connected right now.</b> Below is a scripted preview with fixed topics.</p>
        <button type="button" onClick={() => { setStatus('checking'); setVisit((v) => v + 1) }}><RefreshCw size={14} /> Try again</button>
      </div>
      <VidyaStudio compact={compact} />
    </div>
  )
  return (
    <div ref={box} className={`vlive${compact ? ' is-compact' : ''}`}>
      <div className="vlive-bar">
        <span><i className={status === 'up' ? 'is-up' : ''} aria-hidden="true" />{status !== 'up' ? 'Connecting…' : session?.local ? 'Live Tutor · owner on this computer' : session?.owner ? 'Live Tutor · unlimited' : 'Live Tutor'}</span>
        {limited && left.left !== null ? (
          <span className="vlive-time"><Timer size={14} /> <b className={left.left <= 60 ? 'is-low' : ''}>{clock(left.left)}</b><em>left</em><Presentation size={14} /> <b className={(left.teachLeft ?? 0) <= 20 ? 'is-low' : ''}>{clock(left.teachLeft ?? 0)}</b><em>class</em></span>
        ) : null}
        <div>
          {session?.signedIn && !session.local ? <button type="button" onClick={() => void signOut()} title={session.email}><LogOut size={14} /> <span>Sign out</span></button> : null}
          <button type="button" onClick={() => void box.current?.requestFullscreen?.()}><Maximize2 size={14} /> <span>Full screen</span></button>
        </div>
      </div>
      <div className="vlive-body">
        {status !== 'up' || !session ? <div className="vlive-wait"><span className="vidya-wait" /></div>
          : !session.signedIn ? <SignIn session={session} onDone={take} />
            : over ? (
              <div className="vlive-gate">
                <h3>Your free time is complete</h3>
                <p>You have used your {Math.round(session.limits.total / 60)} minutes with Vidya. To keep learning, bring the full Tutor to your institution.</p>
                <Link to="/contact" className="vlive-cta">Contact us <ArrowRight size={16} /></Link>
              </div>
            ) : <iframe ref={frame} src={APP} title="Vidya, the Ek Bharat.AI Tutor" allow="microphone; autoplay; fullscreen" />}
        {toast ? <p className="vlive-toast" role="status">{toast}</p> : null}
      </div>
    </div>
  )
}

const IDEAS = ['Organic Chemistry basics', 'Class 10 Electricity for my board exam', 'Python from zero, 30 minutes a day', 'Explain the French Revolution']

/** The learner's own topic or requirement, in their own words. */
export function TopicForm() {
  const [text, setText] = useState('')
  const [language, setLanguage] = useState<TutorLang>('en')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    handTopic(text, language)
    window.dispatchEvent(new Event(START))
    document.getElementById('classroom')?.scrollIntoView({ behavior: 'smooth' })
  }
  return (
    <form className="vtopic" onSubmit={submit}>
      <label htmlFor="vtopic-in">What do you want to learn?</label>
      <div className="vtopic-row">
        <input id="vtopic-in" value={text} maxLength={400} onChange={(e) => setText(e.target.value)} placeholder="Any topic, exam or requirement" autoComplete="off" />
        <select value={language} onChange={(e) => setLanguage(e.target.value as TutorLang)} aria-label="Language">
          <option value="en">English</option><option value="hinglish">Hinglish</option><option value="hi">हिन्दी</option>
        </select>
        <button type="submit" disabled={!text.trim()}>Start <ArrowRight size={16} /></button>
      </div>
      <div className="vtopic-ideas">{IDEAS.map((x) => <button key={x} type="button" onClick={() => setText(x)}>{x}</button>)}</div>
    </form>
  )
}
