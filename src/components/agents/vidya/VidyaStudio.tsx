import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { BookOpen, ClipboardCheck, Presentation, Volume2, VolumeX } from 'lucide-react'
import { addHinglish } from './hinglish'
import { LESSONS, type Lang } from './lessons'
import { stopAll } from './voice'
import { VidyaClassroom } from './VidyaClassroom'
import { VidyaBook } from './VidyaBook'
import { VidyaAssess } from './VidyaAssess'
import './vidya.css'
import './studio.css'

export type Mode = 'class' | 'book' | 'assess'
export interface StudioProps {
  lessonId: string
  lang: Lang
  voiceOn: boolean
  wide: boolean
  /** move between the class, a page of the book and the assessment, keeping the same topic */
  open: (mode: Mode, page?: number) => void
}
const MODES = [
  { id: 'class' as Mode, icon: Presentation, t: { en: 'Live class', hi: 'लाइव कक्षा' }, d: { en: 'Vidya teaches at the board', hi: 'विद्या बोर्ड पर पढ़ाती हैं' } },
  { id: 'book' as Mode, icon: BookOpen, t: { en: 'Living book', hi: 'जीवंत किताब' }, d: { en: 'Turn pages, ask about any idea', hi: 'पन्ने पलटें, विचार समझें' } },
  { id: 'assess' as Mode, icon: ClipboardCheck, t: { en: 'Assessment', hi: 'परीक्षा' }, d: { en: 'Hints, checks and a report', hi: 'संकेत, जाँच और रिपोर्ट' } },
].map((m) => ({ ...m, t: addHinglish(m.t), d: addHinglish(m.d) }))
const VOICE = addHinglish({ on: { en: 'Voice on', hi: 'आवाज़ चालू' }, off: { en: 'Captions only', hi: 'केवल कैप्शन' } })
const NOTE = addHinglish({
  en: 'Guided preview · scripted content for this page. The live Tutor teaches from each learner’s own material on the Ek Bharat.AI platform.',
  hi: 'मार्गदर्शित झलक · इस पेज के लिए तय सामग्री। असली ट्यूटर Ek Bharat.AI प्लेटफ़ॉर्म पर हर विद्यार्थी की अपनी सामग्री से पढ़ाता है।',
})
const asMode = (m: string | null): Mode => (m === 'book' || m === 'assess' ? m : 'class')

export function VidyaStudio({ compact = false }: { compact?: boolean }) {
  const [params] = useSearchParams()
  const linked = compact ? null : params.get('mode')
  const [mode, setMode] = useState<Mode>(asMode(linked))
  const [page, setPage] = useState(1)
  const [visit, setVisit] = useState(0)
  const [lessonId, setLessonId] = useState(LESSONS[0]!.id)
  const [lang, setLang] = useState<Lang>('en')
  const [voiceOn, setVoiceOn] = useState(true)
  const [wide, setWide] = useState(() => typeof matchMedia === 'undefined' || matchMedia('(min-width: 1024px)').matches)

  useEffect(() => {
    const mq = matchMedia('(min-width: 1024px)')
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  // links such as /ai-tutor-agent?mode=book#classroom
  useEffect(() => { if (linked) setMode(asMode(linked)) }, [linked, params])

  const open = (m: Mode, p = 1) => { stopAll(); setPage(p); setVisit((v) => v + 1); setMode(m) }
  const props: StudioProps = { lessonId, lang, voiceOn, wide, open }
  const key = `${lessonId}-${visit}`

  return (
    <div className={`vroom vstudio surface-dark${compact ? ' is-compact' : ''}`} lang={lang === 'hx' ? 'hi-Latn' : lang}>
      <div className="vmodes" role="tablist" aria-label="Vidya">
        {MODES.map(({ id, icon: Icon, t, d }) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => { if (mode !== id) open(id) }}>
            <span className="vmodes-icon"><Icon size={19} /></span><span><b>{t[lang]}</b><small>{d[lang]}</small></span>
          </button>
        ))}
      </div>
      <div className="vroom-bar">
        <div className="vroom-tabs" role="tablist" aria-label="Lessons">
          {LESSONS.map((l) => <button key={l.id} type="button" role="tab" aria-selected={l.id === lessonId} onClick={() => { setLessonId(l.id); setPage(1) }} className={l.id === lessonId ? 'is-on' : ''}><span>{l.subject[lang]}</span>{l.title[lang]}</button>)}
        </div>
        <div className="vroom-tools">
          <div className="vroom-seg" role="group" aria-label="Language"><button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button><button type="button" aria-pressed={lang === 'hi'} onClick={() => setLang('hi')}>हिंदी</button><button type="button" aria-pressed={lang === 'hx'} onClick={() => setLang('hx')}>Hinglish</button></div>
          <button type="button" className="vroom-chip" aria-pressed={voiceOn} onClick={() => setVoiceOn((v) => !v)}>{voiceOn ? <Volume2 size={14} /> : <VolumeX size={14} />}{VOICE[voiceOn ? 'on' : 'off'][lang]}</button>
        </div>
      </div>
      {mode === 'class' ? <VidyaClassroom {...props} setLessonId={setLessonId} /> : mode === 'book' ? <VidyaBook key={key} {...props} page={page} /> : <VidyaAssess key={key} {...props} />}
      <p className="vroom-note">{NOTE[lang]}</p>
    </div>
  )
}
