import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import './studio.css'

const DOORS = [
  { t: 'Any topic you choose', d: 'Type your own goal. Vidya asks only what she still needs, then builds your roadmap.', cta: 'Tell her your goal', art: <div className="vd-class">x² − 5x + 6 = 0<i /><i /></div> },
  { t: 'A book written for you', d: 'She writes the lesson from your topic or your notes, then teaches it live, page by page.', cta: 'Open your notebook', art: <div className="vd-book"><i /><i /><i /></div> },
  { t: 'Practice and assessment', d: 'Checked questions, guided hints, revision and progress that uses only what you have done.', cta: 'Start practising', art: <div className="vd-exam"><i>k = 1</i><i>k = 0</i><i>k = −1</i></div> },
]

/** What the live Tutor does; each card leads to it. */
export function VidyaDoors() {
  return (
    <div className="vdoors">
      {DOORS.map((x) => (
        <Link key={x.t} to="/ai-tutor-agent#classroom" className="vdoor">
          <div className="vdoor-art" aria-hidden="true">{x.art}</div>
          <div className="vdoor-copy"><b>{x.t}</b><p>{x.d}</p><span>{x.cta} <ArrowRight size={15} /></span></div>
        </Link>
      ))}
    </div>
  )
}
