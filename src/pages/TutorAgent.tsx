import { useEffect, useRef } from 'react'
import { BookOpenCheck, Calculator, FileText, Gauge, Languages, Repeat, ShieldCheck, Workflow } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Jaali } from '../components/ui/Jaali'
import { SectionHeading } from '../components/ui/SectionHeading'
import { FinalCta } from '../components/sections/FinalCta'
import { useReveal } from '../hooks/useReveal'
import { Vidya } from '../components/agents/vidya/Vidya'
import { TopicForm, VidyaLive } from '../components/agents/vidya/VidyaLive'
import { VidyaDoors } from '../components/agents/vidya/VidyaDoors'
import { AgentRoster } from '../components/agents/AgentRoster'
import '../components/agents/vidya/vidya.css'

/** What the live Tutor on the Ek Bharat.AI platform does (the app embedded on this page). */
const POWERS = [
  { icon: BookOpenCheck, t: 'Socratic teaching, not answer dumping', d: 'Asks first, then gives graded hints. Graded work never receives a full worked solution, and a stuck student is walked back to the missing prerequisite.' },
  { icon: FileText, t: 'Answers from your own notes, with pages', d: 'Upload PDFs, slides or notes. Every answer that uses them cites the exact page; anything unsupported is labelled general knowledge or uncertain.' },
  { icon: Calculator, t: 'Numbers checked by a maths engine', d: 'Results the model writes are recomputed by a deterministic SymPy service before a student sees them. Unverified numbers are hidden, not guessed.' },
  { icon: Gauge, t: 'An evidence-based learning profile', d: 'Mastery comes from many answers over several days, with stated confidence — one quiz is never treated as mastery.' },
  { icon: Repeat, t: 'Revision that sticks', d: 'FSRS spaced repetition and an adaptive study planner that respects exam dates, daily time and prerequisites, and recovers after missed days.' },
  { icon: Languages, t: 'English, Hindi and Hinglish', d: 'Explanations in the language the learner understands best, with technical terms kept the way they are taught.' },
  { icon: ShieldCheck, t: 'Private by design', d: 'Each institution’s data is isolated; a student’s notes and progress are visible only to that student. India-hosted application data.' },
  { icon: Workflow, t: 'Any AI model, no lock-in', d: 'Runs through the provider-independent Ek Bharat.AI gateway — hosted or self-hosted models, chosen by configuration.' },
]

export default function TutorAgentPage() {
  const ref = useRef<HTMLDivElement>(null)
  useReveal(ref)
  useEffect(() => {
    document.title = 'Vidya — AI Tutor Agent — Ek भारत.AI'
  }, [])

  return (
    <div ref={ref}>
      {/* Hero */}
      <section className="atmos relative overflow-hidden pb-10 pt-28 md:pt-36">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute inset-0" style={{ background: 'radial-gradient(45% 55% at 75% 40%, #e8b77833, transparent 70%), radial-gradient(40% 50% at 15% 20%, #3a90aa2e, transparent 70%)' }} />
          <div className="grid-bg absolute inset-0 opacity-50 [mask-image:radial-gradient(70%_70%_at_30%_35%,black,transparent)]" />
        </div>
        <Jaali fade="left" opacity={0.05} size={44} />
        <div className="container-x relative grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div data-reveal aria-hidden="true" className="tri-hairline mb-7 w-24" />
            <p data-reveal className="eyebrow">AI agents · education</p>
            <h1 data-reveal="1" className="display mt-6 text-[clamp(2.7rem,5.6vw,5rem)] leading-[1.02] text-fg">
              Meet <span className="serif-accent text-gradient">Vidya</span>,
              <br />
              your AI tutor.
            </h1>
            <p data-reveal="2" className="mt-6 max-w-xl text-[1.1rem] leading-relaxed text-muted">
              A personal tutor that teaches from what each student studies — at a Smart Board, step by step, in English, Hindi or Hinglish — and checks understanding instead of handing out answers.
            </p>
            <div data-reveal="3" className="mt-8"><TopicForm /></div>
            <div data-reveal="3" className="mt-7 flex flex-wrap gap-3">
              <Button to="#classroom">Open Vidya</Button>
              <Button to="/contact" variant="secondary">Bring Vidya to your institution</Button>
            </div>
            <dl data-reveal="4" className="mt-11 grid max-w-xl grid-cols-3 gap-4 border-t border-line pt-6">
              {[['Page-cited', 'answers from notes'], ['3 languages', 'English · हिन्दी · Hinglish'], ['Checked', 'every number']].map(([a, b]) => (
                <div key={a}>
                  <dt className="text-[18px] font-semibold text-fg">{a}</dt>
                  <dd className="mt-1 text-[12.5px] text-muted">{b}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div data-reveal="2" className="relative mx-auto h-[min(560px,70vw)] min-h-[380px] w-full max-w-[520px]">
            <div className="absolute left-1/2 top-1/2 aspect-square w-[88%] -translate-x-1/2 -translate-y-[48%] rounded-full" style={{ background: 'radial-gradient(closest-side, #e8b77840, #8fdcec22 55%, transparent 72%)' }} aria-hidden="true" />
            <Vidya framing="hero" className="vspot-vidya" />
          </div>
        </div>
      </section>

      <section className="relative pt-6">
        <div className="container-x"><VidyaDoors /></div>
      </section>

      {/* The real Tutor */}
      <section id="classroom" className="relative scroll-mt-24 py-16 md:py-20">
        <div className="container-x">
          <SectionHeading
            eyebrow="Live Tutor"
            title={<>Your topic, <span className="serif-accent text-gradient">taught live.</span></>}
            lead="This is the real Ek Bharat.AI Tutor. Tell Vidya any goal or upload your notes: she plans it, writes the book, teaches it live, sets practice and tracks progress. To begin again with a clean slate, press Reset inside the app."
          />
          <div data-reveal className="mt-10">
            <VidyaLive />
          </div>
        </div>
      </section>

      {/* Under the hood */}
      <section className="relative py-20">
        <div className="container-x">
          <SectionHeading
            eyebrow="What powers Vidya"
            title={<>Built to make students <span className="serif-accent text-gradient">independent.</span></>}
            lead="The tutor runs on the Ek Bharat.AI platform. These are the guarantees behind every lesson."
          />
          <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {POWERS.map(({ icon: Icon, t, d }, i) => (
              <div key={t} data-reveal={String(i % 4)} className="group bg-[var(--color-ink-900,#f7fafb)] p-6 transition-colors duration-500 hover:bg-white">
                <span className="grid size-10 place-items-center rounded-xl bg-[linear-gradient(135deg,#f3d3a6,#9fe1ee)] text-[#0b1d2b]"><Icon size={18} /></span>
                <h3 className="mt-5 text-[15.5px] font-semibold leading-snug text-fg">{t}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The rest of the team */}
      <section className="relative pb-24 pt-4">
        <div className="container-x">
          <AgentRoster exclude="tutor" />
        </div>
      </section>

      <FinalCta title="Give every student a patient tutor." body="Tell us about your institution, courses and learners. We’ll set up a pilot of the Ek Bharat.AI Tutor on your own material." />
    </div>
  )
}
