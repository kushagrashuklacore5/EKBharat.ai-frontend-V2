import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, ClipboardCheck, MessageCircleQuestion, Pause, Volume2 } from 'lucide-react'
import { Vidya, type VidyaHandle } from './Vidya'
import { BookStage } from './BookStage'
import { BookFigure } from './BookFigure'
import { addHinglish } from './hinglish'
import { LESSONS } from './lessons'
import { STUDY, type BookBlock } from './studio'
import { useVidyaVoice } from './useVidyaVoice'
import type { StudioProps } from './VidyaStudio'

const UI = addHinglish({
  en: { page: 'Page', of: 'of', read: 'Read with Vidya', stop: 'Pause reading', ask: 'Ask Vidya', contents: 'Contents', note: 'Vidya explains', noteIdle: 'Choose “Ask Vidya” under a line and she explains it more simply, without losing your place.', practice: 'Ready to practise?', practiseBody: 'Five questions on these pages, with guided hints.', go: 'Take the assessment', idle: 'Turn a page by dragging its edge, or let me read it to you.', label: 'Reading with you', source: 'Course material', tip: 'Remember', exam: 'Exam point', example: 'Worked example', summary: 'In short', sub: 'Prepared by your Tutor', prev: 'Previous page', next: 'Next page' },
  hi: { page: 'पृष्ठ', of: '/', read: 'विद्या के साथ पढ़ें', stop: 'पढ़ना रोकें', ask: 'विद्या से पूछें', contents: 'विषय-सूची', note: 'विद्या समझाती हैं', noteIdle: 'किसी पंक्ति के नीचे “विद्या से पूछें” दबाइए, वे उसे सरल करके समझाएँगी और आपकी जगह वही रहेगी।', practice: 'अभ्यास के लिए तैयार?', practiseBody: 'इन पृष्ठों पर पाँच सवाल, संकेतों के साथ।', go: 'परीक्षा दें', idle: 'किनारा खींचकर पन्ना पलटिए, या मुझसे पढ़वाइए।', label: 'आपके साथ पढ़ रही हैं', source: 'पाठ्य सामग्री', tip: 'याद रखें', exam: 'परीक्षा बिंदु', example: 'हल किया गया उदाहरण', summary: 'संक्षेप में', sub: 'आपके ट्यूटर द्वारा तैयार', prev: 'पिछला पृष्ठ', next: 'अगला पृष्ठ' },
})
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function VidyaBook({ lessonId, lang, voiceOn, wide, page, open }: StudioProps & { page: number }) {
  const t = UI[lang]
  const lesson = LESSONS.find((l) => l.id === lessonId)!
  const pages = STUDY[lessonId]!.book
  const vidya = useRef<VidyaHandle>(null)
  const desk = useRef<HTMLDivElement>(null)
  const { begin, live, speak, stop, caption, setCaption } = useVidyaVoice(vidya, lang, voiceOn)
  const [cur, setCur] = useState(page)
  const [active, setActive] = useState<number | null>(null)
  const [reading, setReading] = useState(false)
  const [note, setNote] = useState<{ page: number; i: number } | null>(null)

  const halt = useCallback(() => { stop(); setReading(false); setActive(null); vidya.current?.setState('idle') }, [stop])
  // a language or voice change ends the current reading
  useEffect(() => { halt(); setNote(null); setCaption('') }, [lang, voiceOn, halt, setCaption])

  const aim = (pageNo: number, i: number) => () => {
    const r = desk.current?.querySelector(`[data-b="${pageNo}-${i}"]`)?.getBoundingClientRect()
    return r ? { x: r.left + 4, y: r.top + Math.min(r.height / 2, 24) } : null
  }
  const present = (pageNo: number, i: number) => {
    setActive(i)
    if (wide) { vidya.current?.pointAt(aim(pageNo, i)); vidya.current?.play('point_to_board', 'board') } else vidya.current?.play('explain_with_open_palms')
  }
  const goTo = (n: number) => { if (n < 1 || n > pages.length) return; halt(); setCur(n) }

  const read = async () => {
    const my = begin()
    setReading(true); setNote(null)
    for (let n = cur; n <= pages.length; n++) {
      if (n !== cur) { setActive(null); vidya.current?.play('audience_explanation'); setCur(n); await wait(1500); if (!live(my)) return }
      const blocks = pages[n - 1]!.blocks
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i]!
        present(n, i)
        await speak(b.say?.[lang] ?? (b.term ? `${b.term[lang]} ${b.text[lang]}` : b.text[lang]), my)
        if (!live(my)) return
        await wait(220)
        if (!live(my)) return
      }
    }
    halt()
  }
  const ask = async (pageNo: number, i: number, b: BookBlock) => {
    const my = begin()
    setReading(false); setActive(i); setNote({ page: pageNo, i })
    vidya.current?.play('thoughtful_pause')
    await wait(650)
    if (!live(my)) return
    vidya.current?.play('explain_with_open_palms')
    await speak(b.ask![lang], my)
    if (live(my)) { setActive(null); vidya.current?.setState('idle') }
  }

  const block = (b: BookBlock, n: number, i: number, ghost: boolean) => {
    const body = (() => {
      switch (b.type) {
        case 'heading': return <h3>{b.text[lang]}</h3>
        case 'definition': return <p><dfn>{b.term?.[lang]}</dfn> {b.text[lang]}</p>
        case 'formula': return <p className="vbk-formula">{b.text[lang]}</p>
        case 'list': return <><p className="vbk-label">{b.text[lang]}</p><ol>{b.items?.[lang].map((x) => <li key={x}>{x}</li>)}</ol></>
        case 'figure': return <figure><BookFigure kind={b.figure!} lang={lang} /><figcaption>{b.text[lang]}</figcaption></figure>
        case 'text': return <p>{b.text[lang]}</p>
        default: return <><p className="vbk-label">{t[b.type]}</p><p>{b.text[lang]}</p></>
      }
    })()
    return (
      <section key={i} data-b={ghost ? undefined : `${n}-${i}`} className={`vbk-block is-${b.type}${!ghost && active === i && n === cur ? ' is-active' : ''}`}>
        {body}
        {b.ask ? <button type="button" className="vbk-ask" disabled={ghost} onClick={() => void ask(n, i, b)}><MessageCircleQuestion size={13} /> {t.ask}</button> : null}
      </section>
    )
  }
  const noteBlock = note ? pages[note.page - 1]!.blocks[note.i]! : null

  return (
    <>
      <div className="vroom-main is-book">
        <div className="vroom-stage">
          <div className="vroom-floor" aria-hidden="true" />
          <Vidya ref={vidya} framing={wide ? 'stage' : 'portrait'} className="vroom-vidya" greet={false} />
          <div className="vroom-badge"><span className={`vroom-dot${reading ? ' is-playing' : ''}`} aria-hidden="true" /><div><strong>Vidya</strong><small>{t.label}</small></div></div>
        </div>
        <div className="vdesk" ref={desk}>
          <div className="vdesk-bar">
            <button type="button" onClick={() => goTo(cur - 1)} disabled={cur <= 1} aria-label={t.prev}><ChevronLeft size={17} /></button>
            <span aria-live="polite">{t.page} {cur} {t.of} {pages.length}</span>
            <button type="button" onClick={() => goTo(cur + 1)} disabled={cur >= pages.length} aria-label={t.next}><ChevronRight size={17} /></button>
            <button type="button" className="vdesk-read" onClick={() => (reading ? halt() : void read())}>{reading ? <Pause size={15} /> : <Volume2 size={15} />} {reading ? t.stop : t.read}</button>
          </div>
          <BookStage cur={cur} total={pages.length} title={lesson.title[lang]} subtitle={t.sub} onTurn={goTo} render={(n, ghost) => {
            const pg = pages[n - 1]!
            return <><p className="vbk-kicker">{pg.section[lang]}</p>{pg.blocks.map((b, i) => block(b, n, i, ghost))}<span className="vbk-folio">{n}</span></>
          }} />
        </div>
        <aside className="vroom-rail">
          <section>
            <h4>{t.contents}</h4>
            <ol className="vtoc">{pages.map((p, i) => <li key={i}><button type="button" aria-current={cur === i + 1 ? 'page' : undefined} onClick={() => goTo(i + 1)}><span>{i + 1}</span>{p.section[lang]}</button></li>)}</ol>
          </section>
          <section aria-live="polite">
            <h4>{t.note}</h4>
            {noteBlock ? <div className="vnote" key={`${note!.page}-${note!.i}`}><b>{noteBlock.term?.[lang] ?? noteBlock.text[lang]}</b><p>{noteBlock.ask![lang]}</p><span className="vroom-cite"><BookOpen size={12} /> {t.source} · p. {note!.page}</span></div> : <p className="vrail-idle">{t.noteIdle}</p>}
          </section>
          <section className="vrail-next"><b>{t.practice}</b><p>{t.practiseBody}</p><button type="button" onClick={() => open('assess')}><ClipboardCheck size={15} /> {t.go}</button></section>
        </aside>
      </div>
      <div className="vroom-captions is-plain"><div className="vroom-cap"><p>{caption || t.idle}</p></div></div>
    </>
  )
}
