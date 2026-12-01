import type { Lang } from './lessons'
import { toSpoken } from './spoken'
import type { VisemeCue } from './types'
import { estimateSeconds, visemeTrack } from './visemes'

/**
 * Vidya's voice on the website: the browser's own speech synthesis (no server, no keys). The live Tutor uses
 * a neural Indian-English/Hindi voice through the platform; here we use whatever voice the device provides,
 * and fall back to captions (same timing, same lip-sync) when there is none for the chosen language.
 */
export interface Spoken {
  cues: VisemeCue[]
  /** seconds into the sentence, kept close to the real voice using word-boundary events */
  clock: () => number
  /** 0..1 progress of the sentence, for the caption highlight */
  progress: () => number
  done: Promise<void>
  cancel: () => void
}

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null)

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null
export function voices(): Promise<SpeechSynthesisVoice[]> {
  const s = synth()
  if (!s) return Promise.resolve([])
  voicesReady ??= new Promise((ok) => {
    const now = s.getVoices()
    if (now.length) return ok(now)
    const t = setTimeout(() => ok(s.getVoices()), 1500)
    s.addEventListener('voiceschanged', () => { clearTimeout(t); ok(s.getVoices()) }, { once: true })
  })
  return voicesReady
}

/** best voice for the language: Indian locale first, then any of that language; prefers natural/female-sounding names */
export async function pickVoice(lang: Lang): Promise<SpeechSynthesisVoice | null> {
  const all = await voices()
  const want = lang === 'hi' ? ['hi-IN', 'hi'] : lang === 'hx' ? ['hi-IN', 'hi', 'en-IN'] : ['en-IN', 'en-GB', 'en-US', 'en']
  const nice = /(neerja|swara|kalpana|heera|veena|lekha|aditi|female|zira|natural|google)/i
  for (const tag of want) {
    const list = all.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(tag.toLowerCase()))
    if (list.length) return list.find((v) => nice.test(v.name)) ?? list[0]!
  }
  return null
}

export function say(text: string, opts: { voice: SpeechSynthesisVoice | null; lang: Lang; rate?: number; muted?: boolean }): Spoken {
  const rate = opts.rate ?? 0.98
  // a Hindi voice reads Hinglish naturally only when the Hindi words are in Devanagari; captions stay in Roman letters
  if (opts.lang === 'hx' && opts.voice?.lang.toLowerCase().startsWith('hi')) text = toSpoken(text)
  const est = estimateSeconds(text, rate)
  const cues = visemeTrack(text, est)
  const start = performance.now()
  let offset = 0
  let finished = false
  let resolve!: () => void
  const done = new Promise<void>((r) => { resolve = r })
  const s = synth()
  const elapsed = () => (performance.now() - start) / 1000
  const finish = () => { if (!finished) { finished = true; resolve() } }

  if (opts.muted || !s || !opts.voice) {
    // captions mode: the sentence plays on the estimated timeline
    const timer = setTimeout(finish, est * 1000 + 250)
    return {
      cues,
      clock: () => (finished ? est + 1 : elapsed()),
      progress: () => Math.min(1, elapsed() / est),
      done,
      cancel: () => { clearTimeout(timer); finish() },
    }
  }

  const u = new SpeechSynthesisUtterance(text)
  u.voice = opts.voice
  u.lang = opts.voice.lang
  u.rate = rate
  u.pitch = 1.04
  let charAt = 0
  // word boundaries keep the estimated mouth timeline on the real voice (never more than a moment apart)
  u.onboundary = (e) => {
    charAt = e.charIndex
    const estHere = estimateSeconds(text.slice(0, e.charIndex), rate) - 0.2
    offset = Math.max(-1.5, Math.min(1.5, estHere - elapsed()))
  }
  u.onend = finish
  u.onerror = finish
  s.cancel()
  s.speak(u)
  // some engines drop the end event: never hang the lesson
  const guard = setTimeout(finish, est * 2500 + 3000)
  void done.then(() => clearTimeout(guard))
  return {
    cues,
    clock: () => (finished ? est + 1 : elapsed() + offset),
    progress: () => (finished ? 1 : Math.max(Math.min(1, (elapsed() + offset) / est), charAt / Math.max(1, text.length))),
    done,
    cancel: () => { s.cancel(); finish() },
  }
}

export const stopAll = () => synth()?.cancel()
