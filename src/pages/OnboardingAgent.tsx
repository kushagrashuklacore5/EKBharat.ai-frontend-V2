import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'

const ONBOARDING_PORTAL_URL = 'http://localhost:5055'

/** The signed-in workspace sections. The key is what appears in this page's URL (?section=…). */
const SECTIONS = {
  overview: { path: '/admin/dashboard', label: 'Overview' },
  import: { path: '/admin/student-import', label: 'Import students' },
  students: { path: '/admin/students', label: 'Students' },
} as const
type Section = keyof typeof SECTIONS

const isSection = (v: string | null): v is Section => !!v && Object.hasOwn(SECTIONS, v)
const sectionForPath = (path: unknown): Section | null =>
  (Object.keys(SECTIONS) as Section[]).find((k) => SECTIONS[k].path === path) ?? null

export default function OnboardingAgentPage() {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [params, setParams] = useSearchParams()
  const [frameHeight, setFrameHeight] = useState(1680)
  // null = public page or sign-in (auto-height); otherwise the open workspace section (fills the screen)
  const [section, setSection] = useState<Section | null>(null)
  const [signedInSeen, setSignedInSeen] = useState(false)

  // Read once: later changes come from the portal and must not reload the iframe.
  const [src] = useState(() => {
    const wanted = params.get('section')
    return isSection(wanted) ? ONBOARDING_PORTAL_URL + SECTIONS[wanted].path : ONBOARDING_PORTAL_URL
  })

  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow || e.origin !== ONBOARDING_PORTAL_URL) return
      if (e.data?.type !== 'SOA_FRAME_HEIGHT') return
      const open = sectionForPath(e.data.path)
      setSection(open)
      if (open) setSignedInSeen(true)
      else if (typeof e.data.height === 'number') setFrameHeight(Math.max(820, Math.ceil(e.data.height)))
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [])

  // Keep the address bar and title on the section the portal is showing
  // (replace: the iframe navigation already added the history entry).
  const current = params.get('section')
  useEffect(() => {
    document.title = `${section ? `${SECTIONS[section].label} · ` : ''}Student Onboarding Agent — Ek भारत.AI`
    if (!signedInSeen || section === current) return
    setParams(section ? { section } : {}, { replace: true, preventScrollReset: true })
  }, [section, signedInSeen, current, setParams])

  return (
    <div
      data-fullscreen-app={section ? '' : undefined}
      className={`bg-[#f4f1ea] pt-18 sm:pt-20 ${section ? 'flex h-svh flex-col' : ''}`}
    >
      {/* Minimal Back Navigation */}
      <div className={section ? 'shrink-0 px-3 pb-2' : 'mx-auto max-w-[1120px] px-5 pt-4 sm:px-8'}>
        <Link
          to="/ai-agents"
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-black/10 bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#172e42] shadow-2xs backdrop-blur-xs hover:bg-white transition"
        >
          <ArrowLeft size={14} className="shrink-0" />
          <span>Back to 3D Showcase</span>
        </Link>
      </div>

      {/* Public page: grows with its content, one page scrollbar.
          Workspace: fills the screen; each section scrolls inside, so the section menu stays visible. */}
      <iframe
        ref={iframeRef}
        src={src}
        title="Student Onboarding Agent — Live Portal"
        scrolling="no"
        className={`block w-full border-0 bg-[#f4f1ea] ${section ? 'min-h-0 flex-1' : ''}`}
        style={section ? undefined : { height: `${frameHeight}px`, minHeight: '820px' }}
      />

      {/* Smooth Gradient Bridge into EkBharat Footer (#dbe4e9) */}
      {!section && (
        <div
          aria-hidden="true"
          className="h-24 w-full"
          style={{
            background: 'linear-gradient(180deg, #f4f1ea 0%, #e7eae9 45%, #dbe4e9 100%)',
          }}
        />
      )}
    </div>
  )
}
