import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { armsFor, easeArms, REST, type ArmPose } from './poses'
import { STATE_ACTION, stateFor, type Action, type CharacterState, type Vec, type VisemeCue } from './types'
import { OPEN, visemeAt } from './visemes'

/**
 * Vidya, drawn from the Tutor demo's own artwork: transparent pieces cut from the original illustration,
 * never repainted. Arms turn at the shoulder and cuff; mouth shapes and eyelids are made from her own face.
 * One animation loop (no React re-renders): breathing, weight shift, blinks, gestures, pointing and lip-sync.
 */
export type Framing = 'stage' | 'hero' | 'portrait'
export type Gaze = 'audience' | 'board'

interface Layer { file: string; x: number; y: number; w: number; h: number }
interface Face { box: [number, number, number, number]; shapes: Partial<Record<string, string>> }
interface Rig {
  size: [number, number]
  layers: Record<'body' | 'upperL' | 'upperR' | 'foreL' | 'foreR', Layer>
  pivots: Record<'shoulderL' | 'shoulderR' | 'elbowL' | 'elbowR', [number, number]>
  figure: { top: number; bottom: number; centerX: number }
  mouth?: Face
  eyes?: Face
}

export interface VidyaHandle {
  /** change what she is doing; `ms` makes it a one-shot that returns to the previous state */
  setState(s: CharacterState, ms?: number): void
  /** a teaching beat (gesture + where she looks) */
  play(action: Action, gaze?: Gaze, count?: number): void
  /** lip-sync: cues + a clock (seconds since the sentence started); null = mouth closes */
  speak(feed: { cues: VisemeCue[]; clock: () => number } | null): void
  /** screen point she points at with her board-side hand (null = not pointing) */
  pointAt(fn: (() => Vec | null) | null): void
}

const BASE = `${import.meta.env.BASE_URL}vidya2d/`
const LEAN: Partial<Record<CharacterState, number>> = { greeting: 0.7, asking_question: 1.1, listening: 0.8, interrupted: 0.9, encouraging: 0.5, thinking: -0.7, summarising: 0.3 }
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

let rigCache: Promise<{ rig: Rig; img: Record<string, HTMLImageElement> }> | null = null
function loadRig() {
  rigCache ??= (async () => {
    const rig = (await (await fetch(`${BASE}rig.json`)).json()) as Rig
    const img: Record<string, HTMLImageElement> = {}
    const load = (key: string, file: string, optional = false) => new Promise<void>((ok, no) => {
      const i = new Image()
      i.decoding = 'async'
      i.onload = () => { img[key] = i; ok() }
      i.onerror = () => (optional ? ok() : no(new Error(file)))
      i.src = BASE + file
    })
    await Promise.all(Object.entries(rig.layers).map(([k, l]) => load(k, l.file)))
    await Promise.all([
      ...Object.entries(rig.mouth?.shapes ?? {}).map(([s, f]) => (f ? load(`mouth:${s}`, f, true) : Promise.resolve())),
      ...Object.entries(rig.eyes?.shapes ?? {}).map(([s, f]) => (f ? load(`eyes:${s}`, f, true) : Promise.resolve())),
    ])
    return { rig, img }
  })()
  return rigCache
}

export const Vidya = forwardRef<VidyaHandle, { framing: Framing; label?: string; className?: string; greet?: boolean }>(function Vidya(
  { framing, label = 'Vidya, the Ek Bharat.AI Tutor', className, greet = true },
  ref,
) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const s = useRef({
    art: null as Awaited<ReturnType<typeof loadRig>> | null,
    view: { scale: 1, ox: 0, oy: 0, dpr: 1 },
    arms: { ...REST } as ArmPose,
    state: 'idle' as CharacterState,
    action: STATE_ACTION.idle as Action,
    gaze: 'audience' as Gaze,
    oneShot: null as { until: number; back: CharacterState } | null,
    count: 1,
    variant: 0,
    clock: 0,
    beat: 0,
    lean: 0,
    nod: 0,
    blinkT: 2.4,
    blinkLeft: 0,
    mouthMix: {} as Record<string, number>,
    speech: null as { cues: VisemeCue[]; clock: () => number } | null,
    point: null as (() => Vec | null) | null,
  })

  useEffect(() => {
    let live = true
    loadRig().then((a) => { if (live) { s.current.art = a; setReady(true) } }, () => undefined)
    return () => { live = false }
  }, [])

  // fit the figure into the host box (the stage canvas extends to the board side so a pointing arm is never cut off)
  useEffect(() => {
    const el = host.current
    const c = canvas.current
    if (!el || !c || !ready) return
    const fit = () => {
      const r = el.getBoundingClientRect()
      const a = s.current.art!.rig
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = framing === 'stage' ? r.width * 1.9 : r.width
      const h = r.height
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
      c.style.width = `${w}px`
      c.style.height = `${h}px`
      const top = a.figure.top - 6
      const bottom = framing === 'portrait' ? 760 : a.figure.bottom + 4
      const scale = Math.min(h / (bottom - top), (r.width * (framing === 'portrait' ? 0.95 : 1)) / 620)
      s.current.view = { scale, dpr, ox: r.width / 2 - a.figure.centerX * scale, oy: framing === 'portrait' ? 4 - top * scale : h - (bottom - top) * scale - top * scale }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ready, framing])

  // the single animation loop
  useEffect(() => {
    if (!ready) return
    const st = s.current
    const reduced = reducedMotion()
    if (greet) {
      st.state = 'greeting'
      st.action = 'welcome_and_wave'
      st.oneShot = { until: 2.4, back: 'idle' }
    }
    let raf = 0
    let last = performance.now()
    const toScreen = (p: [number, number]): Vec => {
      const r = canvas.current!.getBoundingClientRect()
      const v = st.view
      return { x: r.left + v.ox + p[0] * v.scale, y: r.top + v.oy + p[1] * v.scale }
    }
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (document.hidden) { last = now; return }
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const c = canvas.current
      const a = st.art
      if (!c || !a) return
      st.clock += dt
      st.beat = (st.beat + dt / 3.4) % 1
      if (st.oneShot && st.clock >= st.oneShot.until) {
        st.state = st.oneShot.back
        st.action = STATE_ACTION[st.state]
        st.oneShot = null
      }
      // pointing: aim her board-side arm at the live board element
      const target = st.gaze === 'board' ? st.point?.() ?? null : null
      let aimDeg: number | null = null
      if (target) {
        const sh = toScreen(a.rig.pivots.shoulderR)
        aimDeg = (Math.atan2(target.y - sh.y, target.x - sh.x) * 180) / Math.PI
      }
      st.arms = easeArms(st.arms, armsFor(st.action, st.state, st.beat, st.variant, aimDeg, reduced, st.count), dt, st.state === 'interrupted' ? 16 : target ? 9 : 5.5)
      st.lean += ((LEAN[st.state] ?? 0) - st.lean) * (1 - Math.exp(-3 * dt))

      const g = c.getContext('2d')!
      const { rig, img } = a
      const v = st.view
      const P = rig.pivots
      const A = st.arms
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, c.width, c.height)
      g.imageSmoothingEnabled = true
      g.imageSmoothingQuality = 'high'
      const breath = reduced ? 0 : Math.sin(st.clock * 1.25)
      const sway = reduced ? 0 : Math.sin(st.clock * 0.5) * 0.25 + Math.sin(st.clock * 0.31) * 0.35 + st.lean
      const feet: [number, number] = [rig.figure.centerX, rig.figure.bottom]
      g.setTransform(v.dpr * v.scale, 0, 0, v.dpr * v.scale, v.dpr * v.ox, v.dpr * v.oy)
      const nodding = !reduced && (st.state === 'greeting' || st.state === 'encouraging' || st.state === 'celebrating')
      st.nod += ((nodding ? 1 : 0) - st.nod) * (1 - Math.exp(-4 * dt))
      const bob = st.nod * Math.max(0, Math.sin(st.clock * 5.2)) * 2.2
      g.translate(feet[0], feet[1])
      g.rotate((sway * Math.PI) / 180)
      g.translate(-feet[0], -feet[1])
      g.translate(0, -breath * 0.9 + bob)
      const draw = (k: keyof Rig['layers']) => {
        const l = rig.layers[k]
        g.drawImage(img[k]!, l.x, l.y, l.w, l.h)
      }
      const arm = (side: 'L' | 'R') => {
        const sh = P[side === 'L' ? 'shoulderL' : 'shoulderR']
        const el = P[side === 'L' ? 'elbowL' : 'elbowR']
        g.save()
        g.translate(sh[0], sh[1]); g.rotate(((side === 'L' ? A.upL : A.upR) * Math.PI) / 180); g.translate(-sh[0], -sh[1])
        g.save()
        g.translate(el[0], el[1]); g.rotate(((side === 'L' ? A.foL : A.foR) * Math.PI) / 180); g.translate(-el[0], -el[1])
        draw(side === 'L' ? 'foreL' : 'foreR')
        g.restore()
        draw(side === 'L' ? 'upperL' : 'upperR')
        g.restore()
      }
      arm('L'); arm('R'); draw('body')

      // lips: the estimated sound of the text at this moment, crossfaded so fast speech never flickers
      const face = (part: 'mouth' | 'eyes', shape: string, alpha = 1) => {
        const f = rig[part]
        const i = img[`${part}:${shape}`]
        if (f && i && alpha > 0.02) {
          g.globalAlpha = Math.min(1, alpha)
          g.drawImage(i, f.box[0], f.box[1], f.box[2], f.box[3])
          g.globalAlpha = 1
        }
      }
      if (rig.mouth) {
        const want = st.speech && st.state !== 'interrupted' ? visemeAt(st.speech.cues, st.speech.clock()) : null
        const shape = want && want !== 'rest' ? want : null
        const strength = !shape ? 0 : shape === 'mbp' || shape === 'fv' ? 1 : Math.min(1, 0.35 + OPEN[shape])
        const k = st.state === 'interrupted' ? 1 : 1 - Math.exp(-40 * dt)
        for (const key of Object.keys(rig.mouth.shapes)) {
          const goal = key === shape ? strength : 0
          st.mouthMix[key] = (st.mouthMix[key] ?? 0) + (goal - (st.mouthMix[key] ?? 0)) * k
        }
        for (const [key, alpha] of Object.entries(st.mouthMix)) face('mouth', key, alpha)
      }
      // blinks
      st.blinkT -= dt
      if (st.blinkT <= 0) { st.blinkLeft = 0.15; st.blinkT = 2.2 + Math.random() * 3.6 }
      let blink = 0
      if (st.blinkLeft > 0) { st.blinkLeft -= dt; blink = Math.sin(Math.max(0, Math.min(1, 1 - st.blinkLeft / 0.15)) * Math.PI) }
      if (blink > 0.5) face('eyes', 'closed')
      else if (blink > 0.15) face('eyes', 'half')
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [ready, greet])

  useImperativeHandle(ref, () => ({
    setState(next, ms) {
      const st = s.current
      if (st.state === 'greeting' && st.oneShot && next !== 'interrupted' && next !== 'listening') { st.oneShot.back = next; return }
      const back = st.state === 'hover' ? 'idle' : st.state
      st.state = next
      st.action = STATE_ACTION[next]
      st.gaze = 'audience'
      st.oneShot = ms ? { until: st.clock + ms / 1000, back: back === next ? 'idle' : back } : null
      if (next === 'interrupted') { st.speech = null; st.oneShot = { until: st.clock + 0.35, back: 'listening' } }
    },
    play(action, gaze = 'audience', count) {
      const st = s.current
      if (count) st.count = count
      if (st.state === 'interrupted') return
      if (st.state === 'greeting' && st.oneShot) { st.oneShot.back = stateFor(action); return }
      if (action !== st.action) st.variant++
      st.action = action
      st.gaze = gaze
      st.state = stateFor(action)
      st.oneShot = null
    },
    speak(feed) { s.current.speech = feed },
    pointAt(fn) { s.current.point = fn },
  }), [])

  return (
    <div ref={host} className={`vidya-host is-${framing}${className ? ` ${className}` : ''}`} role="img" aria-label={label}>
      <canvas ref={canvas} className="vidya-canvas" aria-hidden="true" />
      {!ready ? <span className="vidya-wait" aria-hidden="true" /> : null}
    </div>
  )
})
