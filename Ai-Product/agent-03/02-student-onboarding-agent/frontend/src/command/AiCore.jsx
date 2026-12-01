import { useEffect, useRef, useState } from "react";

/*
 * The agent's visual presence: an abstract luminous core (no cartoon face).
 * Its colour, rings and inner "lens" follow the mood, which always comes from real
 * application state (see workflow.js).
 */
// Each mood has one colour with a meaning: indigo = the AI, sky = reading, violet = reasoning,
// amber = needs the admin, teal = done. Tuned for the dark "stage" the core lives on.
export const MOOD_COLOR = {
  idle: "#6558E8",
  received: "#6558E8",
  receiving: "#3985F6",
  analysing: "#3985F6",
  thinking: "#6558E8",
  processing: "#6558E8",
  waiting: "#E3A21E",
  warning: "#E98772",
  success: "#19A7A0",
};
export const MOOD_LABEL = {
  idle: "Standing by",
  received: "File received",
  receiving: "Receiving",
  analysing: "Analysing",
  thinking: "Thinking",
  processing: "Processing",
  waiting: "Awaiting you",
  warning: "Needs attention",
  success: "Complete",
};

function Lens({ mood, c }) {
  switch (mood) {
    case "analysing":
    case "receiving":
      return (
        <g>
          <rect x="82" y="99" width="36" height="2.4" rx="1.2" fill={c}>
            <animate attributeName="y" values="88;111;88" dur="1.6s" repeatCount="indefinite" />
          </rect>
          <circle cx="100" cy="100" r="15" fill="none" stroke={c} strokeOpacity="0.5" strokeWidth="1.2" />
        </g>
      );
    case "thinking":
    case "processing":
      return (
        <g fill={c}>
          {[88, 100, 112].map((x, i) => (
            <circle key={x} cx={x} cy="100" r="3.2">
              <animate attributeName="opacity" values="0.25;1;0.25" dur="1.2s" begin={`${i * 0.2}s`} repeatCount="indefinite" />
            </circle>
          ))}
        </g>
      );
    case "warning":
      return (
        <g fill={c}>
          <rect x="97.6" y="84" width="4.8" height="21" rx="2.4" />
          <circle cx="100" cy="113" r="3" />
        </g>
      );
    case "success":
      return <path d="M86 101 l9 9 l19 -21" fill="none" stroke={c} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" style={{ strokeDasharray: 1, animation: "cc-draw .8s var(--cc-ease) both" }} />;
    case "waiting":
      return (
        <g fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round">
          <circle cx="100" cy="100" r="14" strokeOpacity="0.35" />
          <path d="M100 91 v9 l6 4" />
        </g>
      );
    default:
      return (
        <g>
          <circle cx="100" cy="100" r="9" fill={c} opacity="0.95" />
          <circle cx="100" cy="100" r="16" fill="none" stroke={c} strokeOpacity="0.4" />
        </g>
      );
  }
}

export default function AiCore({ mood = "idle", size = 220, className = "" }) {
  const c = MOOD_COLOR[mood] || MOOD_COLOR.idle;
  return (
    <div className={`cc-core ${className}`} data-mood={mood} style={{ width: size, height: size }} role="img" aria-label={`AI assistant: ${MOOD_LABEL[mood] || mood}`}>
      <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
        <defs>
          <radialGradient id={`orb-${mood}`} cx="42%" cy="36%" r="70%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="22%" stopColor={c} stopOpacity="0.85" />
            <stop offset="62%" stopColor={c} stopOpacity="0.22" />
            <stop offset="100%" stopColor="#EEF0FF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`halo-${mood}`} cx="50%" cy="50%" r="50%">
            <stop offset="55%" stopColor={c} stopOpacity="0.22" />
            <stop offset="100%" stopColor={c} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`scan-${mood}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={c} stopOpacity="0" />
            <stop offset="1" stopColor={c} stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="98" fill={`url(#halo-${mood})`} />
        <g className="r3"><circle cx="100" cy="100" r="92" fill="none" stroke={c} strokeOpacity="0.22" strokeDasharray="1 6" /></g>
        <g className="r1">
          <circle cx="100" cy="100" r="80" fill="none" stroke={c} strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="60 20 8 20 120 40" />
        </g>
        <g className="r2">
          <circle cx="100" cy="100" r="67" fill="none" stroke={c} strokeOpacity="0.3" strokeWidth="5" strokeDasharray="1.5 7" />
        </g>
        <g className="scan"><path d="M100 100 L176 100 A76 76 0 0 0 154 46 Z" fill={`url(#scan-${mood})`} /></g>
        <g className="orbit">
          <circle cx="100" cy="26" r="3.4" fill={c} />
          <circle cx="164" cy="137" r="2.6" fill={c} opacity="0.8" />
          <circle cx="36" cy="137" r="2" fill={c} opacity="0.6" />
        </g>
        <circle className="alert" cx="100" cy="100" r="58" fill="none" stroke={c} strokeWidth="2" />
        <circle className="bloom" cx="100" cy="100" r="58" fill="none" stroke={c} strokeWidth="2" />
        <circle className="orb" cx="100" cy="100" r="46" fill={`url(#orb-${mood})`} />
        <circle cx="100" cy="100" r="30" fill="#26334A" fillOpacity="0.92" />
        <Lens mood={mood} c={c} />
      </svg>
    </div>
  );
}

/** Types a message out once per change; screen readers get the whole sentence immediately. */
export function useTypewriter(text, speed = 16) {
  const [shown, setShown] = useState(text);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (reduced) { setShown(text); return undefined; }
    let i = 0;
    setShown("");
    const id = setInterval(() => {
      i = Math.min(text.length, i + 2);
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, speed, reduced]);
  return shown;
}

/**
 * Ambient particles. With `stream`, particles are drawn towards the target point
 * (data travelling into the AI core). Pauses when the tab is hidden; off for reduced motion.
 */
export function ParticleField({ stream = false, color = "#7fd6c2", target = [0.5, 0.5], density = 1, className = "" }) {
  const ref = useRef(null);
  const live = useRef({ stream, color, target });
  live.current = { stream, color, target };
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const N = Math.round(70 * density);
    const spawn = (edge) => {
      if (edge) {
        const a = Math.random() * Math.PI * 2;
        const R = Math.max(w, h) * 0.6;
        return { x: w / 2 + Math.cos(a) * R, y: h / 2 + Math.sin(a) * R, vx: 0, vy: 0, s: Math.random() * 1.6 + 0.6, life: 1 };
      }
      return { x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.15, vy: (Math.random() - 0.5) * 0.15, s: Math.random() * 1.4 + 0.4, life: 1 };
    };
    const P = Array.from({ length: N }, () => spawn(false));
    const tick = () => {
      const { stream: st, color: col, target: tg } = live.current;
      ctx.clearRect(0, 0, w, h);
      const tx = tg[0] * w, ty = tg[1] * h;
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        if (st) {
          const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
          p.vx += (dx / d) * 0.12; p.vy += (dy / d) * 0.12;
          p.vx *= 0.94; p.vy *= 0.94;
          if (d < 18) P[i] = spawn(true);
        } else {
          p.vx += (Math.random() - 0.5) * 0.02; p.vy += (Math.random() - 0.5) * 0.02;
          p.vx *= 0.99; p.vy *= 0.99;
          if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) P[i] = spawn(false);
        }
        p.x += p.vx; p.y += p.vy;
        ctx.globalAlpha = st ? 0.85 : 0.45;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
        ctx.fill();
        if (st) {
          ctx.globalAlpha = 0.25;
          ctx.strokeStyle = col;
          ctx.lineWidth = p.s * 0.8;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 6, p.y - p.vy * 6);
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(tick); };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener("visibilitychange", onVis); };
  }, [density]);
  return <canvas ref={ref} className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden="true" />;
}
