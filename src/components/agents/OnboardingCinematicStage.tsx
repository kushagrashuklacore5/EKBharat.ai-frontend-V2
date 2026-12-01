import { useEffect, useRef, useState } from 'react'

interface OnboardingCinematicStageProps {
  reducedMotion?: boolean
}

export function OnboardingCinematicStage({ reducedMotion = false }: OnboardingCinematicStageProps) {
  const [floatY, setFloatY] = useState(0)
  const [rotationAngle, setRotationAngle] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStartX, setDragStartX] = useState(0)
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 })
  const containerRef = useRef<HTMLDivElement>(null)

  // Natural 60 FPS organic breathing float
  useEffect(() => {
    if (reducedMotion) return

    let rafId = 0
    const loop = (currentTime: number) => {
      const y = Math.sin((currentTime / 1000) * 1.8) * 2.2
      setFloatY(y)

      if (!isDragging) {
        setRotationAngle((prev) => {
          if (Math.abs(prev) < 0.1) return 0
          return prev * 0.92
        })
      }

      rafId = requestAnimationFrame(loop)
    }

    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [isDragging, reducedMotion])

  // Mouse tilt handlers
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    setMouseOffset({ x: x * 12, y: y * 8 })
  }

  const handleMouseLeave = () => {
    setMouseOffset({ x: 0, y: 0 })
    setIsDragging(false)
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true)
    setDragStartX(e.clientX)
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleDrag = (e: React.MouseEvent) => {
    if (!isDragging) return
    const delta = e.clientX - dragStartX
    setRotationAngle(Math.max(-16, Math.min(16, delta * 0.14)))
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      className="relative flex-1 w-full h-full flex flex-col items-center justify-between overflow-visible select-none cursor-grab active:cursor-grabbing"
    >
      {/* Bluish Atmospheric Stage Backdrop (matching Vaani's signature cyan/blue glow edge-to-edge) */}
      <div
        className="pointer-events-none absolute -inset-5 transition-all duration-700"
        style={{
          background: `radial-gradient(circle at ${50 + mouseOffset.x * 1.5}% ${48 + mouseOffset.y * 1.5}%, rgba(56, 189, 248, 0.34) 0%, rgba(34, 211, 238, 0.20) 38%, rgba(14, 116, 144, 0.08) 65%, transparent 84%)`,
        }}
      />

      {/* Main Character Stage - Grounded directly on cyan holographic pedestal */}
      <div
        className="relative flex-1 w-full flex flex-col items-center justify-end pb-8 sm:pb-10 z-10"
        style={{
          transform: `perspective(1100px) translateY(${floatY}px) rotateY(${rotationAngle + mouseOffset.x * 0.55}deg) rotateX(${-mouseOffset.y * 0.35}deg)`,
          transition: isDragging ? 'none' : 'transform 0.15s ease-out',
        }}
        onMouseMove={handleDrag}
      >
        <div className="relative flex flex-col items-center justify-end">
          <picture>
            <source srcSet="/brand/onboarding_agent/onboarding-character-transparent.webp?v=4" type="image/webp" />
            <img
              src="/brand/onboarding_agent/onboarding-character-transparent.webp?v=4"
              alt="Onboarding Agent — 3D Character"
              className="relative z-10 h-[390px] sm:h-[450px] lg:h-[500px] w-auto object-contain filter drop-shadow-[0_18px_32px_rgba(14,75,105,0.28)] pointer-events-none select-none"
              style={{
                maskImage: 'linear-gradient(to top, transparent 0%, black 8px, black 100%)',
                WebkitMaskImage: 'linear-gradient(to top, transparent 0%, black 8px, black 100%)',
              }}
              loading="eager"
            />
          </picture>

          {/* Holographic Cyan Pedestal Floor Ring (matching Vaani's glowing platform) */}
          <div
            className="pointer-events-none absolute -bottom-1 w-[250px] sm:w-[300px] h-[34px] rounded-[100%]"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(34, 211, 238, 0.42) 0%, rgba(56, 189, 248, 0.14) 48%, transparent 75%)',
              border: '1.5px solid rgba(34, 211, 238, 0.45)',
              boxShadow: '0 0 25px rgba(34, 211, 238, 0.32)',
              transform: 'translateY(14px)',
              filter: 'blur(0.4px)',
            }}
          />

          {/* Grounded Contact Shadow right under shoes */}
          <div
            className="pointer-events-none absolute -bottom-0.5 w-[170px] h-[14px] rounded-[100%] bg-slate-950/60 blur-[4px]"
            style={{ transform: 'translateY(10px)' }}
          />
        </div>
      </div>

      {/* Bottom Telemetry HUD Bar */}
      <div className="relative z-10 flex w-full flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-3 text-[12px]">
        <div className="flex items-center gap-3">
          <span className="font-mono text-faint">HUMANOID RIG:</span>
          <span className="font-mono font-medium text-fg">FORWARD KINEMATICS · 60 FPS</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-muted">
          <span>ROTATE: DRAG</span>
          <span>·</span>
          <span>SWITCH: ← → ARROWS</span>
        </div>
      </div>
    </div>
  )
}
