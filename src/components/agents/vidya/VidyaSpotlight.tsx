import { Link } from 'react-router'
import { ArrowRight, BookOpenCheck, Calculator, FileText, Languages, Repeat } from 'lucide-react'
import { Vidya } from './Vidya'
import './vidya.css'

const PILLS = [
  { icon: FileText, t: 'Page-cited answers' },
  { icon: BookOpenCheck, t: 'Socratic hints' },
  { icon: Calculator, t: 'Checked maths' },
  { icon: Languages, t: 'English · हिन्दी · Hinglish' },
  { icon: Repeat, t: 'Spaced revision' },
]

/** "Meet Vidya" band for the AI Agents page: the tutor greets you and leads to the live lesson. */
export function VidyaSpotlight() {
  return (
    <section className="relative py-16 md:py-20">
      <div className="container-x">
        <Link to="/ai-tutor-agent#classroom" className="vspot surface-dark group block" aria-label="Meet Vidya, the AI Tutor Agent — watch a live lesson">
          <div className="vspot-copy">
            <p className="vspot-eyebrow">New · AI Tutor Agent</p>
            <h2>
              Meet <span>Vidya.</span>
              <br />
              <em>A tutor that teaches from what you study.</em>
            </h2>
            <p className="vspot-lead">
              She reads the learner’s own notes, explains step by step at a Smart Board, answers with page citations, checks every number and adapts to what the student actually knows — in English, Hindi or Hinglish.
            </p>
            <ul className="vspot-pills">
              {PILLS.map(({ icon: Icon, t }, i) => (
                <li key={t} style={{ animationDelay: `${0.15 + i * 0.08}s` }}>
                  <Icon size={14} /> {t}
                </li>
              ))}
            </ul>
            <span className="vspot-cta">
              Watch Vidya teach <ArrowRight size={16} />
            </span>
          </div>
          <div className="vspot-stage">
            <div className="vspot-halo" aria-hidden="true" />
            <Vidya framing="hero" className="vspot-vidya" />
            <div className="vspot-card is-a" aria-hidden="true">
              <small>Ask your notes</small>
              <b>“Why are leaves green?”</b>
              <span>notes.pdf · p. 1</span>
            </div>
            <div className="vspot-card is-b" aria-hidden="true">
              <small>Learning profile</small>
              <b>Limits · Learning</b>
              <i><span /></i>
            </div>
          </div>
        </Link>
      </div>
    </section>
  )
}
