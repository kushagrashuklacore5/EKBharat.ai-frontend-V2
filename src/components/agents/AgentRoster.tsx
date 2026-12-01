import { Link } from 'react-router'
import { ArrowUpRight, GraduationCap, PhoneCall, ClipboardCheck, ShieldCheck, Network } from 'lucide-react'

/** Every agent with its own live showcase page. Order = how a learner/customer journey meets them. */
export const ROSTER = [
  { id: 'tutor', to: '/ai-tutor-agent', name: 'Vidya', role: 'AI Tutor Agent', line: 'Teaches from the learner’s own notes, in English and Hindi, and checks understanding.', icon: GraduationCap, hue: '#e8b778', badge: 'Live lesson' },
  { id: 'vaani', to: '/ai-calling-agents', name: 'Vaani', role: 'AI Calling Agent', line: 'Bilingual voice agent that handles calls, qualifies leads and books follow-ups.', icon: PhoneCall, hue: '#8fdcec', badge: 'Voice demo' },
  { id: 'assessment', to: '/ai-assessment-agent', name: 'Assessment', role: 'AI Assessment Agent', line: 'Rubric-grounded marking with cited justification and educator approval.', icon: ClipboardCheck, hue: '#8cc39b', badge: 'Studio demo' },
  { id: 'integrity', to: '/anti-cheat-agent', name: 'Integrity', role: 'Anti-Cheat Proctoring Agent', line: 'Presence, audio and session signals into an auditable review queue.', icon: ShieldCheck, hue: '#c9a7f0', badge: 'Proctoring demo' },
  { id: 'orchestrator', to: '/ai-orchestration', name: 'Orchestrator', role: 'Multi-Agent Orchestrator', line: 'Plans the work, routes each step to the right agent and model, keeps humans in the loop.', icon: Network, hue: '#9db8ff', badge: 'Architecture' },
] as const

export function AgentRoster({ exclude, heading = true }: { exclude?: string; heading?: boolean }) {
  const list = ROSTER.filter((a) => a.id !== exclude)
  return (
    <div>
      {heading ? (
        <div className="mb-8 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">The agent team</p>
            <h2 className="display mt-4 text-[clamp(1.9rem,3.4vw,2.8rem)] leading-[1.05] text-fg">
              Specialists that <span className="serif-accent text-gradient">work together.</span>
            </h2>
          </div>
          <p className="max-w-md text-[14.5px] leading-relaxed text-muted">Each agent has its own live demo. The orchestrator connects them into one governed system.</p>
        </div>
      ) : null}
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        {list.map((a, i) => {
          const Icon = a.icon
          return (
            <li key={a.id} data-reveal={String(i % 4)}>
              <Link
                to={a.to}
                className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white/70 p-5 shadow-[var(--shadow-sm)] transition-all duration-500 hover:-translate-y-1 hover:border-line-strong hover:shadow-[var(--shadow-lg)]"
              >
                <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-60" style={{ background: a.hue }} />
                <span className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl text-[#0b1d2b]" style={{ background: `linear-gradient(135deg, ${a.hue}, #ffffff)` }}>
                    <Icon size={18} />
                  </span>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-faint">0{i + 1}</span>
                </span>
                <span className="mt-4 text-[17px] font-semibold text-fg">{a.name}</span>
                <span className="text-[12.5px] font-medium text-cyan">{a.role}</span>
                <span className="mt-2 flex-1 text-[13.5px] leading-relaxed text-muted">{a.line}</span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                  {a.badge}
                  <ArrowUpRight size={15} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
