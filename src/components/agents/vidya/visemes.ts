/**
 * Text-derived mouth shapes (from the Tutor demo). Browser voices give no phoneme timings, so this is an
 * ESTIMATE: the sounds come from the spoken text and are spread over the speech's duration.
 */
import type { Viseme, VisemeCue } from './types'

const LATIN: Record<string, Viseme> = { a: 'aa', e: 'ee', i: 'ee', y: 'ee', o: 'oh', u: 'oo', w: 'oo', m: 'mbp', b: 'mbp', p: 'mbp', f: 'fv', v: 'fv', l: 'l', r: 'l', t: 'td', d: 'td', n: 'td', s: 'td', z: 'td', c: 'kg', k: 'kg', g: 'kg', q: 'kg', j: 'td', x: 'kg', h: 'aa' }
const DEVA_GROUPS: [string, Viseme][] = [
  ['अआाहऑ', 'aa'], ['इईिीएऐेैयऍ', 'ee'], ['उऊुू', 'oo'], ['ओऔोौॉ', 'oh'], ['पबभम', 'mbp'], ['फव', 'fv'], ['लर', 'l'],
  ['तथदधनटठडढणसशषजझचछ', 'td'], ['कखगघङ', 'kg'],
]
const DEVA: Record<string, Viseme> = Object.fromEntries(DEVA_GROUPS.flatMap(([chars, v]) => [...chars].map((c) => [c, v])))
const weight = (v: Viseme) => (v === 'aa' || v === 'ee' || v === 'oo' || v === 'oh' ? 1.5 : v === 'rest' ? 1 : 0.8)
const PAUSE: Record<string, number> = { ',': 2.2, ';': 2.6, ':': 2.6, '.': 4.5, '?': 4.5, '!': 4.5, '।': 4.5, ' ': 0.7 }

function soundsOf(text: string): { v: Viseme; w: number }[] {
  const out: { v: Viseme; w: number }[] = []
  for (const ch of text.toLowerCase().normalize('NFC')) {
    const pause = PAUSE[ch]
    if (pause !== undefined) {
      const last = out.at(-1)
      if (last?.v === 'rest') last.w = Math.max(last.w, pause)
      else out.push({ v: 'rest', w: pause })
      continue
    }
    const v = LATIN[ch] ?? DEVA[ch] ?? (/\d/.test(ch) ? 'ee' : null)
    if (!v) continue
    const last = out.at(-1)
    if (last?.v === v) last.w += weight(v) * 0.6
    else out.push({ v, w: weight(v) })
  }
  return out
}

export function visemeTrack(text: string, durationSec: number): VisemeCue[] {
  const s = soundsOf(text)
  const total = s.reduce((n, x) => n + x.w, 0)
  if (!total || !(durationSec > 0)) return [{ t: 0, v: 'rest' }]
  let at = 0
  const cues = s.map((x) => {
    const c: VisemeCue = { t: (at / total) * durationSec, v: x.v }
    at += x.w
    return c
  })
  cues.push({ t: durationSec, v: 'rest' })
  return cues
}

export function visemeAt(cues: VisemeCue[], t: number): Viseme {
  if (!cues.length || t < cues[0]!.t) return 'rest'
  let lo = 0
  let hi = cues.length - 1
  while (lo < hi) {
    const m = Math.ceil((lo + hi) / 2)
    if (cues[m]!.t <= t) lo = m
    else hi = m - 1
  }
  return cues[lo]!.v
}

/** how open the jaw is for each shape (drives the mouth-shape strength) */
export const OPEN: Record<Viseme, number> = { rest: 0, mbp: 0, fv: 0.12, aa: 1, ee: 0.35, oo: 0.35, oh: 0.7, l: 0.4, td: 0.22, kg: 0.38 }

/** spoken length estimate (seconds) at normal pace, used for captions-only mode and lip timing */
export const estimateSeconds = (text: string, rate = 1) => Math.max(1.4, (soundsOf(text).reduce((n, x) => n + x.w, 0) * 0.062) / rate)
