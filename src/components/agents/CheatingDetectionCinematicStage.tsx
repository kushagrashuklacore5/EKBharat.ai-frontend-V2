import { useEffect, useRef, useState } from 'react'

// Cheating-detection character (static transparent PNG)
const CHEAT_GIF = '/brand/cheating_detection_character.png'

interface CheatingDetectionCinematicStageProps {
  reducedMotion?: boolean
}

export function CheatingDetectionCinematicStage({
  reducedMotion = false,
}: CheatingDetectionCinematicStageProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 })
  const [floatY, setFloatY] = useState(0)

  // Gentle idle float, in sync with the card's other agents.
  useEffect(() => {
    if (reducedMotion) return
    let rafId = 0
    const loop = (t: number) => {
      setFloatY(Math.sin((t / 1000) * 1.6) * 3)
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [reducedMotion])

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    setMouseOffset({ x: x * 8, y: y * 5 })
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setMouseOffset({ x: 0, y: 0 })}
      className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-3xl select-none"
    >
      {/* Ambient radial lighting (red accent to match the cheating-detection agent) */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-700"
        style={{
          background: `radial-gradient(circle at ${50 + mouseOffset.x * 2}% ${
            50 + mouseOffset.y * 2
          }%, rgba(225, 29, 72, 0.07) 0%, rgba(225, 29, 72, 0.02) 45%, transparent 75%)`,
        }}
      />

      {/* Center stage: full-body animated character — fills the card */}
      <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden">
        <div
          className="relative flex h-full w-full items-center justify-center transition-transform duration-75 ease-out"
          style={{
            transform: `perspective(1200px) rotateY(${mouseOffset.x}deg) rotateX(${-mouseOffset.y}deg) translateY(${floatY}px)`,
          }}
        >
          <img
            src={CHEAT_GIF}
            alt="Cheating Detection Agent — animated character guarding exam integrity"
            className="relative z-10 h-full w-full object-contain pointer-events-none scale-[1.02]"
            style={{
              filter:
                'drop-shadow(0 0 30px rgba(225, 29, 72, 0.22)) drop-shadow(0 16px 30px rgba(0,0,0,0.55))',
            }}
          />
        </div>
      </div>

      {/* Bottom telemetry HUD — consistent with the other agent viewports */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-3 text-[12px]">
        <div className="flex items-center gap-3">
          <span className="font-mono text-faint">PROCTOR ENGINE:</span>
          <span className="font-mono font-medium text-fg">VISION · AUDIO · TELEMETRY</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-muted">
          <span>REAL-TIME FLAGGING</span>
          <span>·</span>
          <span>SWITCH: ← → ARROWS</span>
        </div>
      </div>
    </div>
  )
}
