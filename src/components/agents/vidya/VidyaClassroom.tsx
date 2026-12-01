import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Hand, Pause, Play, RotateCcw, BookOpen, BookOpenCheck, ClipboardCheck, Sparkles, FileText, CheckCircle2, CircleDashed, Lightbulb } from 'lucide-react'
import { Vidya, type VidyaHandle } from './Vidya'
import { addHinglish } from './hinglish'
import { LESSONS, type Block, type Lang, type Lesson, type Segment } from './lessons'
import { pickVoice, say, stopAll, type Spoken } from './voice'
import type { Action } from './types'
import type { StudioProps } from './VidyaStudio'

type Phase = 'ready' | 'playing' | 'paused' | 'raised' | 'answering' | 'check' | 'done'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const STATE_LABEL: Record<Lang, Record<string, string>> = addHinglish({
  en: { ready: 'Ready to teach', playing: 'Teaching', paused: 'Paused', raised: 'Listening to you', answering: 'Answering from your notes', check: 'Checking your understanding', done: 'Lesson complete' },
  hi: { ready: 'पढ़ाने के लिए तैयार', playing: 'पढ़ा रही हैं', paused: 'रुका हुआ', raised: 'आपकी बात सुन रही हैं', answering: 'आपके नोट्स से उत्तर', check: 'समझ की जाँच', done: 'पाठ पूरा हुआ' },
})
const UI: Record<Lang, Record<string, string>> = addHinglish({
  en: {
    take: 'Take the assessment', book: 'Open the book', start: 'Start the lesson', raise: 'Raise hand', resume: 'Continue lesson', repeat: 'Repeat that', restart: 'Restart', board: 'Smart Board',
    grounded: 'Grounded in', path: 'Lesson path', ask: 'Ask your notes', mastery: 'Learning profile',
    noVoice: 'No voice for this language on this device — showing captions.', check: 'Quick check', done: 'Lesson complete',
    evidence: 'answer recorded', notEnough: 'Not enough evidence yet — one answer is never treated as mastery.', learning: 'Learning',
    another: 'Try the other lesson', replay: 'Replay',
    source: 'Course material', idle: 'Press start — Vidya will greet you and begin.', interrupted: 'Vidya stopped to listen. What would you like?',
  },
  hi: {
    take: 'परीक्षा दें', book: 'किताब खोलें', start: 'पाठ शुरू करें', raise: 'हाथ उठाएँ', resume: 'पाठ जारी रखें', repeat: 'फिर से बताइए', restart: 'फिर से शुरू', board: 'स्मार्ट बोर्ड',
    grounded: 'आधार', path: 'पाठ का क्रम', ask: 'अपने नोट्स से पूछें', mastery: 'सीखने की प्रोफ़ाइल',
    noVoice: 'इस डिवाइस पर इस भाषा की आवाज़ नहीं है — कैप्शन दिखाए जा रहे हैं।', check: 'छोटी जाँच', done: 'पाठ पूरा हुआ',
    evidence: 'उत्तर दर्ज हुआ', notEnough: 'अभी पर्याप्त प्रमाण नहीं — एक उत्तर को कभी महारत नहीं माना जाता।', learning: 'सीख रहे हैं',
    another: 'दूसरा पाठ आज़माएँ', replay: 'फिर से चलाएँ',
    source: 'पाठ्य सामग्री', idle: 'शुरू करें दबाइए — विद्या आपका स्वागत करके पढ़ाना शुरू करेंगी।', interrupted: 'विद्या आपकी बात सुनने के लिए रुकी हैं। आप क्या चाहेंगे?',
  },
})
const BLOCK_LABEL = addHinglish({ tip: { en: 'Remember', hi: 'याद रखें' }, example: { en: 'Worked example', hi: 'हल किया गया उदाहरण' } })

/** the gesture for a sentence, from what it does on the board (same rules as the Tutor's choreography) */
function actionFor(seg: Segment, block: Block | undefined, index: number): Action {
  if (seg.kind === 'question') return 'ask_student_question'
  if (seg.kind === 'summary') return 'conclude_lesson'
  if (seg.kind === 'tip') return 'emphasize_important_point'
  if (seg.kind === 'intro') return 'welcome_and_wave'
  if (block?.type === 'formula') return 'trace_equation'
  if (block && (block.type === 'definition' || block.type === 'example' || block.type === 'list')) return 'point_to_board'
  return index % 2 ? 'explain_with_open_palms' : 'audience_explanation'
}

function BlockView({ b, lang, steps, active }: { b: Block; lang: Lang; steps: number; active: boolean }) {
  const cls = `vb is-${b.type}${active ? ' is-active' : ''}`
  switch (b.type) {
    case 'heading': return <h3 data-board={b.id} className={cls}>{b.text[lang]}</h3>
    case 'definition': return <p data-board={b.id} className={cls}><strong>{b.term?.[lang]}</strong> {b.text[lang]}</p>
    case 'formula': return <p data-board={b.id} className={cls}><span className="vb-formula">{b.text[lang]}</span></p>
    case 'tip': return <div data-board={b.id} className={cls}><span className="vb-label"><Lightbulb size={13} /> {BLOCK_LABEL.tip[lang]}</span><p>{b.text[lang]}</p></div>
    default: return (
      <div data-board={b.id} className={cls}>
        <span className="vb-label">{b.type === 'example' ? BLOCK_LABEL.example[lang] : b.text[lang]}</span>
        {b.type === 'example' ? <p className="vb-ex">{b.text[lang].replace(/^[^:]+:\s*/, '')}</p> : null}
        <ol>
          {(b.steps?.[lang] ?? []).slice(0, steps).map((x, i) => <li key={i} data-step={i} className={i === steps - 1 && active ? 'is-current' : ''}><span>{i + 1}</span>{x}</li>)}
        </ol>
      </div>
    )
  }
}

export function VidyaClassroom({ lessonId, setLessonId, lang, voiceOn, wide, open }: StudioProps & { setLessonId: (id: string) => void }) {
  const vidya = useRef<VidyaHandle>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const capFill = useRef<HTMLSpanElement>(null)
  const [noVoice, setNoVoice] = useState(false)
  const [phase, setPhase] = useState<Phase>('ready')
  const [seg, setSeg] = useState(-1)
  const [shown, setShown] = useState<Record<string, number>>({})
  const [active, setActive] = useState<string | null>(null)
  const [caption, setCaption] = useState('')
  const [answer, setAnswer] = useState<number | null>(null)
  const [noteAnswer, setNoteAnswer] = useState<number | null>(null)
  const run = useRef(0)
  const current = useRef<Spoken | null>(null)
  const lesson: Lesson = useMemo(() => LESSONS.find((l) => l.id === lessonId)!, [lessonId])
  const t = UI[lang]

  // caption progress bar, updated per frame without re-rendering
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (capFill.current) capFill.current.style.transform = `scaleX(${current.current ? current.current.progress() : 0})`
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  // stop speaking when leaving the page
  useEffect(() => () => { run.current++; stopAll() }, [])

  const speak = useCallback(async (text: string, my: number) => {
    const voice = voiceOn ? await pickVoice(lang) : null
    setNoVoice(voiceOn && !voice)
    if (run.current !== my) return
    setCaption(text)
    const sp = say(text, { voice, lang, muted: !voiceOn })
    current.current = sp
    vidya.current?.speak(sp)
    await sp.done
    vidya.current?.speak(null)
    if (current.current === sp) current.current = null
  }, [lang, voiceOn])

  const anchor = useCallback((blockId: string, step?: number) => () => {
    const root = boardRef.current
    const el = (step ? root?.querySelector(`[data-board="${blockId}"] [data-step="${step - 1}"]`) : null) ?? root?.querySelector(`[data-board="${blockId}"]`)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.left + 6, y: r.top + Math.min(r.height / 2, 26) }
  }, [])

  const runFrom = useCallback(async (from: number) => {
    const my = ++run.current
    current.current?.cancel()
    setPhase('playing')
    setNoteAnswer(null)
    for (let i = from; i < lesson.segments.length; i++) {
      if (run.current !== my) return
      const s = lesson.segments[i]!
      const block = lesson.blocks.find((b) => b.id === s.block)
      setSeg(i)
      if (block) {
        setShown((m) => ({ ...m, [block.id]: Math.max(m[block.id] ?? 0, s.step ?? (block.steps ? 0 : 1)) }))
        setActive(block.id)
      }
      const action = actionFor(s, block, i)
      const points = wide && (action === 'point_to_board' || action === 'trace_equation') && !!block
      // she introduces content to the student first, turns to point at it, then turns back to finish
      vidya.current?.play(points ? 'explain_with_open_palms' : action, 'audience', s.step)
      vidya.current?.pointAt(points ? anchor(block!.id, s.step) : null)
      if (points) {
        void wait(700).then(() => { if (run.current === my) vidya.current?.play(action, 'board', s.step) })
      }
      await speak(s.say[lang], my)
      if (run.current !== my) return
      vidya.current?.play('audience_explanation', 'audience')
      await wait(320)
    }
    if (run.current !== my) return
    setActive(null)
    setPhase('check')
    vidya.current?.play('ask_student_question')
    await speak(lesson.check.q[lang], my)
  }, [anchor, lang, lesson, speak, wide])

  const reset = useCallback(() => {
    run.current++
    current.current?.cancel()
    stopAll()
    setPhase('ready'); setSeg(-1); setShown({}); setActive(null); setCaption(''); setAnswer(null); setNoteAnswer(null)
    vidya.current?.speak(null)
    vidya.current?.pointAt(null)
    vidya.current?.setState('idle')
  }, [])

  // switching lesson or language starts fresh
  useEffect(() => { reset() }, [lessonId, lang, reset])

  const raiseHand = () => {
    run.current++
    current.current?.cancel()
    vidya.current?.pointAt(null)
    vidya.current?.setState('interrupted')
    setPhase('raised')
    setCaption(t.interrupted)
  }
  const pause = () => {
    run.current++
    current.current?.cancel()
    vidya.current?.setState('idle')
    setPhase('paused')
  }
  const choose = async (i: number) => {
    if (answer !== null) return
    setAnswer(i)
    const my = ++run.current
    const right = i === lesson.check.correct
    vidya.current?.play(right ? 'celebrate_correct_answer' : 'supportive_wrong_answer')
    await speak(right ? lesson.check.cheer[lang] : lesson.check.support[lang], my)
    if (run.current !== my) return
    vidya.current?.play('conclude_lesson')
    setPhase('done')
  }
  const askNotes = async (i: number) => {
    const my = ++run.current
    current.current?.cancel()
    const back = phase
    setPhase('answering')
    setNoteAnswer(i)
    vidya.current?.pointAt(null)
    vidya.current?.play('thoughtful_pause')
    await wait(900)
    if (run.current !== my) return
    vidya.current?.play('explain_with_open_palms')
    await speak(lesson.ask[i]!.a[lang], my)
    if (run.current !== my) return
    vidya.current?.play('audience_explanation')
    setPhase(back === 'playing' || back === 'answering' ? 'paused' : back)
  }

  const shownBlocks = lesson.blocks.filter((b) => (shown[b.id] ?? 0) > 0 || (b.steps && b.id in shown))
  const progress = phase === 'done' ? 1 : seg < 0 ? 0 : (seg + 1) / (lesson.segments.length + 1)

  return (
    <>
      <div className="vroom-main">
        {/* Vidya on stage */}
        <div className="vroom-stage">
          <div className="vroom-floor" aria-hidden="true" />
          <Vidya ref={vidya} framing={wide ? 'stage' : 'portrait'} className="vroom-vidya" />
          <div className="vroom-badge">
            <span className={`vroom-dot is-${phase}`} aria-hidden="true" />
            <div><strong>Vidya</strong><small>{STATE_LABEL[lang][phase]}</small></div>
          </div>
        </div>

        {/* Smart Board */}
        <div className="vroom-board" ref={boardRef}>
          <div className="vroom-board-head">
            <span className="vroom-eyebrow"><Sparkles size={13} /> {t.board}</span>
            <span className="vroom-src"><FileText size={13} /> {t.grounded}: {lesson.notes}</span>
          </div>
          <div className="vroom-board-body" aria-live="polite">
            {phase === 'ready' ? (
              <div className="vroom-start">
                <p className="vroom-kicker">{lesson.subject[lang]} · {lesson.level[lang]}</p>
                <h3>{lesson.title[lang]}</h3>
                <p>{t.idle}</p>
                <button type="button" className="vroom-cta" onClick={() => void runFrom(0)}><Play size={16} /> {t.start}</button>
              </div>
            ) : (
              <>
                {shownBlocks.map((b) => <BlockView key={b.id} b={b} lang={lang} steps={shown[b.id] ?? 0} active={active === b.id} />)}
                {phase === 'check' || phase === 'done' ? (
                  <div className="vroom-check">
                    <span className="vb-label"><BookOpenCheck size={13} /> {t.check}</span>
                    <p className="vroom-q">{lesson.check.q[lang]}</p>
                    <div className="vroom-opts">
                      {lesson.check.options[lang].map((o, i) => {
                        const state = answer === null ? '' : i === lesson.check.correct ? ' is-right' : i === answer ? ' is-wrong' : ' is-dim'
                        return <button key={o} type="button" disabled={answer !== null} onClick={() => void choose(i)} className={state}>{o}</button>
                      })}
                    </div>
                  </div>
                ) : null}
                {noteAnswer !== null ? (
                  <div className="vroom-answer">
                    <p className="vroom-q">{lesson.ask[noteAnswer]!.q[lang]}</p>
                    <p><span className="vroom-tag is-course">{t.source}</span> {lesson.ask[noteAnswer]!.a[lang]}</p>
                    <button type="button" className="vroom-cite" onClick={() => open('book', lesson.ask[noteAnswer]!.page)}><BookOpen size={12} /> {lesson.notes} · p. {lesson.ask[noteAnswer]!.page}</button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>

        {/* side rail */}
        <aside className="vroom-rail">
          <section>
            <h4>{t.path}</h4>
            <ol className="vroom-path">
              {lesson.segments.map((s, i) => {
                const st = phase === 'done' || i < seg || (phase === 'check' && i <= seg) ? 'done' : i === seg ? 'now' : 'todo'
                return <li key={i} className={`is-${st}`}>{st === 'done' ? <CheckCircle2 size={13} /> : <CircleDashed size={13} />}<span>{s.say[lang].split(/[.!?।]/)[0]}</span></li>
              })}
            </ol>
          </section>
          <section>
            <h4>{t.ask}</h4>
            <div className="vroom-asks">
              {lesson.ask.map((a, i) => <button key={i} type="button" disabled={phase === 'ready'} onClick={() => void askNotes(i)}>{a.q[lang]}</button>)}
            </div>
          </section>
          <section>
            <h4>{t.mastery}</h4>
            <div className="vroom-mastery">
              <div className="vroom-meter"><span style={{ width: answer === null ? '8%' : answer === lesson.check.correct ? '46%' : '22%' }} /></div>
              <p><b>{answer === null ? '0' : '1'}</b> {t.evidence} · {t.learning}</p>
              <small>{t.notEnough}</small>
            </div>
          </section>
        </aside>
      </div>

      {/* caption + controls */}
      <div className="vroom-captions">
        <div className="vroom-controls">
          {phase === 'playing' ? <button type="button" onClick={pause} aria-label="Pause"><Pause size={16} /></button> : <button type="button" onClick={() => void runFrom(Math.max(0, seg))} disabled={phase === 'check' || phase === 'done' || phase === 'answering'} aria-label="Play"><Play size={16} /></button>}
          <button type="button" onClick={reset} aria-label={t.restart}><RotateCcw size={15} /></button>
          <button type="button" className="vroom-hand" onClick={raiseHand} disabled={phase !== 'playing'}><Hand size={15} /> {t.raise}</button>
        </div>
        <div className="vroom-cap">
          <p>{phase === 'raised' ? t.interrupted : caption || ' '}</p>
          <span className="vroom-cap-track"><span ref={capFill} /></span>
          {phase === 'raised' ? (
            <div className="vroom-raised">
              <button type="button" onClick={() => void runFrom(Math.max(0, seg))}>{t.repeat}</button>
              <button type="button" onClick={() => void runFrom(Math.min(lesson.segments.length - 1, seg + 1))}>{t.resume}</button>
            </div>
          ) : null}
          {phase === 'done' ? (
            <div className="vroom-raised">
              <button type="button" onClick={() => open('assess')}><ClipboardCheck size={13} className="mr-1.5 inline" />{t.take}</button>
              <button type="button" onClick={() => open('book')}><BookOpen size={13} className="mr-1.5 inline" />{t.book}</button>
              <button type="button" onClick={() => { reset(); setTimeout(() => void runFrom(0), 50) }}>{t.replay}</button>
              <button type="button" onClick={() => setLessonId(LESSONS.find((l) => l.id !== lessonId)!.id)}>{t.another}</button>
            </div>
          ) : null}
          {noVoice ? <small className="vroom-warn">{t.noVoice}</small> : null}
        </div>
        <div className="vroom-progress" aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }} /></div>
      </div>
    </>
  )
}
