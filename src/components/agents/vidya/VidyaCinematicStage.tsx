import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Vidya } from './Vidya'
import './vidya.css'

/** Vidya in the AI Agents character viewport; opens the live Tutor. */
export function VidyaCinematicStage() {
  return (
    <Link to="/ai-tutor-agent" aria-label="Open Vidya, the AI Tutor Agent" className="group relative z-10 flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1">
        <div aria-hidden="true" className="absolute left-1/2 top-1/2 aspect-square h-[88%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(closest-side, #e8b7784d, #8fdcec26 58%, transparent 74%)' }} />
        <Vidya framing="hero" className="vspot-vidya" label="Vidya, the Ek Bharat.AI Tutor, standing and waving" />
      </div>
      <span className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full bg-fg px-5 py-2.5 text-[14px] font-semibold text-ink-950 transition-colors group-hover:bg-electric group-hover:text-white">
        Learn with Vidya <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  )
}
