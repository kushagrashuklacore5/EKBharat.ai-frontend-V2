import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'

const ONBOARDING_PORTAL_URL = 'http://localhost:5055'

export default function OnboardingAgentPage() {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [frameHeight, setFrameHeight] = useState(1680)

  useEffect(() => {
    document.title = 'Student Onboarding Agent — Ek भारत.AI'
  }, [])

  // Auto-sync iframe height so there is only one natural page scrollbar and zero clipping
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === 'SOA_FRAME_HEIGHT' && typeof e.data.height === 'number') {
        setFrameHeight(Math.max(820, Math.ceil(e.data.height)))
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [])

  return (
    <div className="bg-[#f4f1ea] pt-18 sm:pt-20">
      {/* Minimal Back Navigation */}
      <div className="mx-auto max-w-[1120px] px-5 pt-4 sm:px-8">
        <Link
          to="/ai-agents"
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-black/10 bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#172e42] shadow-2xs backdrop-blur-xs hover:bg-white transition"
        >
          <ArrowLeft size={14} className="shrink-0" />
          <span>Back to 3D Showcase</span>
        </Link>
      </div>

      {/* Seamless Full-Width Embedded Webpage (Auto-Resizing Height, Zero Inner Scrollbar) */}
      <iframe
        ref={iframeRef}
        src={ONBOARDING_PORTAL_URL}
        title="Student Onboarding Agent — Live Portal"
        scrolling="no"
        className="block w-full border-0 bg-[#f4f1ea]"
        style={{ height: `${frameHeight}px`, minHeight: '820px' }}
      />

      {/* Smooth Gradient Bridge into EkBharat Footer (#dbe4e9) */}
      <div
        aria-hidden="true"
        className="h-24 w-full"
        style={{
          background: 'linear-gradient(180deg, #f4f1ea 0%, #e7eae9 45%, #dbe4e9 100%)',
        }}
      />
    </div>
  )
}
