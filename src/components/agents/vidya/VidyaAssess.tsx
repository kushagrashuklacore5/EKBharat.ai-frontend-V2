import { useEffect, useRef, useState } from 'react'
import { BookOpen, Check, Lightbulb, Play, RotateCcw, X } from 'lucide-react'
import { Vidya, type VidyaHandle } from './Vidya'
import { addHinglish } from './hinglish'
import { LESSONS, type Lang } from './lessons'
import { STUDY, type Item } from './studio'
import { useVidyaVoice } from './useVidyaVoice'
import type { StudioProps } from './VidyaStudio'

type Sure = 'sure' | 'unsure' | 'guess'
type Talk = (text: string, action: Parameters<VidyaHandle['play']>[0]) => Promise<void>
interface Attempt { correct: boolean; helped: 'none' | 'hints' | 'solution'; sure: Sure | null }
const UI = addHinglish({
  en: { kicker: 'Assessment', intro: 'Five questions. Think first, and ask for a hint whenever you are stuck.', start: 'Start the assessment', q: 'Question', of: 'of', how: 'How sure are you?', sure: 'Sure', unsure: 'Not sure', guess: 'Guessing', check: 'Check answer', answer: 'Your answer', hint: 'Guided hint', nextHint: 'Next hint', solution: 'Show full solution', rule: 'A full solution is recorded as a helped answer, not as evidence of mastery.', right: 'Correct', wrong: 'Not quite', next: 'Next question', finish: 'See your report', read: 'Read page', map: 'Question map', live: 'Evidence so far', own: 'Correct on your own', hints: 'Correct with hints', sol: 'Solution seen', report: 'Your report', correct: 'correct', calib: 'Confidence check', calibGood: 'Your confidence matched your answers.', calibOver: 'You were sure on an answer that was wrong. Re-check it before moving on.', calibUnder: 'You knew more than you thought: some answers you were unsure of were right.', calibNone: 'Mark how sure you are next time, and Vidya can compare it with your results.', topics: 'By topic', again: 'Try again', book: 'Open the book', review: 'Review', ok: 'Independent', helped: 'With help', not: 'This is one sitting, so it is early evidence. The Tutor never calls one quiz mastery.', label: { setup: 'Ready when you are', q: 'Watching how you think', done: 'Reviewing with you' }, undo: 'Clear order', say0: 'Take your time. I am here if you need a hint.', sayDone: 'Well done for finishing. Let us look at your report together.', numErr: 'Enter a number, such as 2.5 or 5/2.', checked: 'Checked on this page by exact rules, with no AI guessing.' },
  hi: { kicker: 'परीक्षा', intro: 'पाँच सवाल। पहले सोचिए, और अटकें तो संकेत माँगिए।', start: 'परीक्षा शुरू करें', q: 'सवाल', of: '/', how: 'आप कितने निश्चित हैं?', sure: 'पक्का', unsure: 'पक्का नहीं', guess: 'अंदाज़ा', check: 'उत्तर जाँचें', answer: 'आपका उत्तर', hint: 'संकेत', nextHint: 'अगला संकेत', solution: 'पूरा हल दिखाएँ', rule: 'पूरा हल देखने पर उत्तर सहायता वाला माना जाता है, महारत का प्रमाण नहीं।', right: 'सही', wrong: 'अभी नहीं', next: 'अगला सवाल', finish: 'रिपोर्ट देखें', read: 'पृष्ठ पढ़ें', map: 'सवालों का नक्शा', live: 'अब तक का प्रमाण', own: 'अपने आप सही', hints: 'संकेत से सही', sol: 'हल देखकर', report: 'आपकी रिपोर्ट', correct: 'सही', calib: 'आत्मविश्वास की जाँच', calibGood: 'आपका आत्मविश्वास उत्तरों से मेल खाया।', calibOver: 'एक गलत उत्तर पर आप निश्चित थे। आगे बढ़ने से पहले उसे दोबारा देखिए।', calibUnder: 'आप जितना सोचते थे उससे ज़्यादा जानते हैं: कुछ अनिश्चित उत्तर सही निकले।', calibNone: 'अगली बार बताइए कि आप कितने निश्चित हैं, ताकि विद्या तुलना कर सकें।', topics: 'विषय अनुसार', again: 'फिर कोशिश करें', book: 'किताब खोलें', review: 'दोहराएँ', ok: 'अपने आप', helped: 'सहायता से', not: 'यह एक ही बार का परिणाम है, इसलिए शुरुआती प्रमाण है। ट्यूटर एक क्विज़ को कभी महारत नहीं मानता।', label: { setup: 'जब आप तैयार हों', q: 'आपकी सोच देख रही हैं', done: 'आपके साथ समीक्षा' }, undo: 'क्रम मिटाएँ', say0: 'आराम से सोचिए। संकेत चाहिए तो मैं यहीं हूँ।', sayDone: 'पूरा करने के लिए शाबाश। चलिए रिपोर्ट साथ में देखते हैं।', numErr: 'कोई संख्या लिखिए, जैसे 2.5 या 5/2।', checked: 'इसी पेज पर तय नियमों से जाँचा गया, AI के अंदाज़े से नहीं।' },
})
/** "2.5", "-3", "5/2" → number; anything else → null */
function parseNumber(s: string): number | null {
  const m = /^([+-]?\d+(?:\.\d+)?)(?:\/([+-]?\d+(?:\.\d+)?))?$/.exec(s.trim().replace(/−/g, '-').replace(/\s+/g, ''))
  if (!m) return null
  const v = Number(m[1]) / (m[2] === undefined ? 1 : Number(m[2]))
  return Number.isFinite(v) ? v : null
}

export function VidyaAssess({ lessonId, lang, voiceOn, wide, open }: StudioProps) {
  const t = UI[lang]
  const lesson = LESSONS.find((l) => l.id === lessonId)!
  const items = STUDY[lessonId]!.items
  const vidya = useRef<VidyaHandle>(null)
  const { begin, live, speak, stop, caption, setCaption } = useVidyaVoice(vidya, lang, voiceOn)
  const [at, setAt] = useState(-1)
  const [log, setLog] = useState<Attempt[]>([])
  const done = at >= items.length
  const item = items[at]

  useEffect(() => { setCaption('') }, [lang, setCaption])
  const talk: Talk = async (text, action) => {
    const my = begin()
    vidya.current?.play(action)
    await speak(text, my)
    if (live(my)) vidya.current?.setState('listening')
  }
  const start = () => { setLog([]); setAt(0); void talk(t.say0, 'ask_student_question') }
  const next = () => {
    const n = at + 1
    setAt(n)
    if (n >= items.length) void talk(t.sayDone, 'conclude_lesson')
    else { stop(); setCaption(''); vidya.current?.setState('listening') }
  }
  const phase = at < 0 ? 'setup' : done ? 'done' : 'q'
  const own = log.filter((a) => a.correct && a.helped === 'none').length
  const hinted = log.filter((a) => a.correct && a.helped === 'hints').length
  const sol = log.filter((a) => a.helped === 'solution').length
  const right = log.filter((a) => a.correct).length
  const over = log.some((a) => a.sure === 'sure' && !a.correct)
  const under = log.some((a) => a.sure && a.sure !== 'sure' && a.correct)
  const calib = !log.some((a) => a.sure) ? t.calibNone : over ? t.calibOver : under ? t.calibUnder : t.calibGood

  return (
    <>
      <div className="vroom-main is-assess">
        <div className="vroom-stage">
          <div className="vroom-floor" aria-hidden="true" />
          <Vidya ref={vidya} framing={wide ? 'stage' : 'portrait'} className="vroom-vidya" greet={false} />
          <div className="vroom-badge"><span className={`vroom-dot is-${phase === 'q' ? 'check' : phase}`} aria-hidden="true" /><div><strong>Vidya</strong><small>{t.label[phase]}</small></div></div>
        </div>

        <div className="vroom-board vexam">
          {phase === 'setup' ? (
            <div className="vroom-start">
              <p className="vroom-kicker">{t.kicker} · {lesson.subject[lang]}</p>
              <h3>{lesson.title[lang]}</h3>
              <p>{t.intro}</p>
              <button type="button" className="vroom-cta" onClick={start}><Play size={16} /> {t.start}</button>
              <p className="vexam-small">{t.checked}</p>
            </div>
          ) : done ? (
            <div className="vreport">
              <p className="vroom-kicker">{t.report} · {lesson.title[lang]}</p>
              <div className="vreport-top">
                <div className="vring" role="img" aria-label={`${right} ${t.of} ${items.length} ${t.correct}`}>
                  <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" /><circle className="is-val" cx="60" cy="60" r="50" pathLength={100} strokeDasharray={`${(right / items.length) * 100} 100`} /></svg>
                  <div><b>{right}/{items.length}</b><small>{t.correct}</small></div>
                </div>
                <div><h4>{t.calib}</h4><p>{calib}</p><small>{t.not}</small></div>
              </div>
              <h4>{t.topics}</h4>
              <ul className="vtopics">
                {items.map((it, i) => {
                  const a = log[i]!
                  const st = !a.correct ? 'review' : a.helped === 'none' ? 'ok' : 'helped'
                  return <li key={i} className={`is-${st}`}><span>{it.concept[lang]}</span><em>{t[st]}</em><button type="button" onClick={() => open('book', it.page)}><BookOpen size={13} /> p. {it.page}</button></li>
                })}
              </ul>
              <div className="vexam-actions">
                <button type="button" className="vbtn is-main" onClick={start}><RotateCcw size={15} /> {t.again}</button>
                <button type="button" className="vbtn" onClick={() => open('book', items[log.findIndex((a) => !a.correct)]?.page ?? 1)}><BookOpen size={15} /> {t.book}</button>
              </div>
            </div>
          ) : item ? (
            <Question key={at} item={item} n={at + 1} total={items.length} lang={lang} talk={talk} open={open} onDone={(a) => setLog((l) => [...l, a])} onNext={next} />
          ) : null}
        </div>

        <aside className="vroom-rail">
          <section>
            <h4>{t.map}</h4>
            <ol className="vmap">{items.map((it, i) => {
              const a = log[i]
              const st = a ? (a.correct ? (a.helped === 'none' ? 'right' : 'helped') : 'wrong') : i === at ? 'now' : 'todo'
              return <li key={i} className={`is-${st}`}><span>{a ? (a.correct ? <Check size={13} /> : <X size={13} />) : i + 1}</span>{it.concept[lang]}</li>
            })}</ol>
          </section>
          <section>
            <h4>{t.live}</h4>
            <dl className="vtally"><div><dt>{t.own}</dt><dd>{own}</dd></div><div><dt>{t.hints}</dt><dd>{hinted}</dd></div><div><dt>{t.sol}</dt><dd>{sol}</dd></div></dl>
            <p className="vrail-idle">{t.rule}</p>
          </section>
        </aside>
      </div>
      <div className="vroom-captions is-plain"><div className="vroom-cap"><p>{caption || t.intro}</p></div></div>
    </>
  )
}

function Question({ item, n, total, lang, talk, open, onDone, onNext }: { item: Item; n: number; total: number; lang: Lang; talk: Talk; open: StudioProps['open']; onDone: (a: Attempt) => void; onNext: () => void }) {
  const t = UI[lang]
  const [pick, setPick] = useState<number | null>(null)
  const [num, setNum] = useState('')
  const [seq, setSeq] = useState<number[]>([])
  const [sure, setSure] = useState<Sure | null>(null)
  const [hints, setHints] = useState(0)
  const [solved, setSolved] = useState(false)
  const [result, setResult] = useState<boolean | null>(null)
  const [err, setErr] = useState('')
  const ready = item.type === 'mcq' ? pick !== null : item.type === 'numeric' ? !!num.trim() : seq.length === item.shuffle!.length

  const hint = () => {
    const h = item.hints[hints]!
    setHints(hints + 1)
    void talk(h[lang], 'explain_with_open_palms')
  }
  const reveal = () => { setSolved(true); void talk(item.solution[lang], 'audience_explanation') }
  const submit = () => {
    if (result !== null || !ready) return
    let ok = false
    if (item.type === 'mcq') ok = pick === item.correct
    else if (item.type === 'order') ok = seq.every((v, i) => v === i)
    else {
      const v = parseNumber(num)
      if (v === null) { setErr(t.numErr); return }
      ok = Math.abs(v - item.answer!) < 1e-9
    }
    setErr('')
    setResult(ok)
    onDone({ correct: ok, helped: solved ? 'solution' : hints ? 'hints' : 'none', sure })
    const why = !ok && pick !== null ? item.why?.[pick]?.[lang] : undefined
    void talk(`${ok ? t.right : t.wrong}. ${why ?? item.solution[lang]}`, ok ? 'celebrate_correct_answer' : 'supportive_wrong_answer')
  }
  const toggle = (v: number) => setSeq((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]))

  return (
    <form className="vq" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="vq-head"><span className="vroom-eyebrow">{t.q} {n} {t.of} {total}</span><span className="vq-track" aria-hidden="true"><i style={{ width: `${((n - (result === null ? 1 : 0)) / total) * 100}%` }} /></span></div>
      <p className="vq-stem">{item.stem[lang]}</p>

      {item.type === 'mcq' ? (
        <div className="vq-opts" role="radiogroup" aria-label={t.answer}>
          {item.options![lang].map((o, i) => <button key={i} type="button" role="radio" aria-checked={pick === i} disabled={result !== null} onClick={() => setPick(i)} className={`${pick === i ? 'is-on' : ''}${result !== null ? (i === item.correct ? ' is-right' : pick === i ? ' is-wrong' : ' is-dim') : ''}`}><span>{String.fromCharCode(65 + i)}</span>{o}</button>)}
        </div>
      ) : item.type === 'numeric' ? (
        <label className="vq-num">{t.answer}<input value={num} onChange={(e) => setNum(e.target.value)} disabled={result !== null} autoComplete="off" placeholder="0" /></label>
      ) : (
        <>
          <div className="vq-opts">
            {item.shuffle!.map((v) => {
              const pos = seq.indexOf(v)
              return <button key={v} type="button" disabled={result !== null} aria-pressed={pos >= 0} onClick={() => toggle(v)} className={`${pos >= 0 ? 'is-on' : ''}${result !== null ? (pos === v ? ' is-right' : ' is-wrong') : ''}`}><span>{pos >= 0 ? pos + 1 : '·'}</span>{item.order![lang][v]}</button>
            })}
          </div>
          {seq.length && result === null ? <button type="button" className="vlink" onClick={() => setSeq([])}>{t.undo}</button> : null}
        </>
      )}
      {err ? <p className="vroom-warn" role="alert">{err}</p> : null}

      {result === null ? (
        <>
          <div className="vq-sure" role="radiogroup" aria-label={t.how}><span>{t.how}</span>{(['sure', 'unsure', 'guess'] as const).map((c) => <button key={c} type="button" role="radio" aria-checked={sure === c} onClick={() => setSure(c)}>{t[c]}</button>)}</div>
          {hints || solved ? <ol className="vq-hints" aria-live="polite">{item.hints.slice(0, hints).map((h, i) => <li key={i}><Lightbulb size={14} /><span>{h[lang]}</span></li>)}{solved ? <li className="is-sol"><Check size={14} /><span>{item.solution[lang]}</span></li> : null}</ol> : null}
          <div className="vexam-actions">
            <button type="submit" className="vbtn is-main" disabled={!ready}>{t.check}</button>
            {hints < item.hints.length ? <button type="button" className="vbtn" onClick={hint}><Lightbulb size={15} /> {hints ? t.nextHint : t.hint}</button> : !solved ? <button type="button" className="vbtn" onClick={reveal}>{t.solution}</button> : null}
          </div>
        </>
      ) : (
        <div className={`vq-result ${result ? 'is-right' : 'is-wrong'}`} role="status">
          <strong>{result ? <Check size={17} /> : <X size={17} />} {result ? t.right : t.wrong}</strong>
          {!result && pick !== null && item.why?.[pick] ? <p>{item.why[pick]![lang]}</p> : null}
          <p>{item.solution[lang]}</p>
          <div className="vexam-actions"><button type="button" className="vbtn is-main" onClick={onNext}>{n === total ? t.finish : t.next}</button></div>
        </div>
      )}
      {result === false && n === total ? <button type="button" className="vlink" onClick={() => open('book', item.page)}>{t.read} {item.page}</button> : null}
    </form>
  )
}
