/*
 * "Ori", the Copilot's little robot sticker. An original character drawn in SVG with the
 * app's signature Cobalt Blue and Violet palette.
 * Idle: floats, blinks, antenna glows. Hover/focus: waves and pops a speech bubble.
 * Motion is CSS-only and switches off for reduced-motion users (see command.css).
 */
export default function RobotBuddy({ size = 76 }) {
  return (
    <svg className="cc-bot" viewBox="0 0 120 130" width={size} height={size * (130 / 120)} aria-hidden="true">
      <defs>
        <linearGradient id="bot-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4f7eff" />
          <stop offset="1" stopColor="#254edb" />
        </linearGradient>
        <linearGradient id="bot-face" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#f0f4ff" />
        </linearGradient>
        <radialGradient id="bot-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#60a5fa" stopOpacity="0.9" />
          <stop offset="1" stopColor="#254edb" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* sticker outline: white border + soft shadow, like a die-cut sticker */}
      <g className="bot-float">
        <ellipse cx="60" cy="124" rx="26" ry="4" fill="#1e293b" opacity="0.14" className="bot-shadow" />

        {/* antenna */}
        <g className="bot-antenna">
          <line x1="60" y1="22" x2="60" y2="10" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy="8" r="9" fill="url(#bot-glow)" className="bot-light-glow" />
          <circle cx="60" cy="8" r="4.5" fill="#38bdf8" stroke="#fff" strokeWidth="1.5" />
        </g>

        {/* left arm (rests) */}
        <path d="M22 78 q-10 6 -8 18" stroke="#fff" strokeWidth="10" strokeLinecap="round" fill="none" />
        <path d="M22 78 q-10 6 -8 18" stroke="#1d40b0" strokeWidth="6" strokeLinecap="round" fill="none" />
        {/* right arm (waves on hover) */}
        <g className="bot-wave">
          <path d="M98 78 q11 -4 12 -18" stroke="#fff" strokeWidth="10" strokeLinecap="round" fill="none" />
          <path d="M98 78 q11 -4 12 -18" stroke="#1d40b0" strokeWidth="6" strokeLinecap="round" fill="none" />
          <circle cx="110" cy="58" r="5" fill="#7c3aed" stroke="#fff" strokeWidth="2" />
        </g>

        {/* body */}
        <rect x="30" y="72" width="60" height="44" rx="16" fill="url(#bot-body)" stroke="#fff" strokeWidth="4" />
        <rect x="46" y="86" width="28" height="14" rx="7" fill="#0f172a" opacity="0.35" />
        <circle cx="53" cy="93" r="2.6" fill="#ffffff" className="bot-led" />
        <circle cx="60" cy="93" r="2.6" fill="#38bdf8" className="bot-led bot-led2" />
        <circle cx="67" cy="93" r="2.6" fill="#a78bfa" className="bot-led bot-led3" />

        {/* head */}
        <rect x="14" y="20" width="92" height="60" rx="24" fill="url(#bot-body)" stroke="#fff" strokeWidth="4" />
        {/* ears */}
        <rect x="6" y="40" width="10" height="20" rx="5" fill="#7c3aed" stroke="#fff" strokeWidth="3" />
        <rect x="104" y="40" width="10" height="20" rx="5" fill="#7c3aed" stroke="#fff" strokeWidth="3" />
        {/* face screen */}
        <rect x="24" y="30" width="72" height="40" rx="16" fill="url(#bot-face)" />
        {/* eyes (blink) */}
        <g className="bot-eyes">
          <ellipse cx="46" cy="49" rx="6" ry="7.5" fill="#1e293b" />
          <ellipse cx="74" cy="49" rx="6" ry="7.5" fill="#1e293b" />
          <circle cx="48" cy="46" r="2.2" fill="#fff" />
          <circle cx="76" cy="46" r="2.2" fill="#fff" />
        </g>
        {/* cheeks + smile */}
        <ellipse cx="36" cy="60" rx="5" ry="3" fill="#f472b6" opacity="0.55" />
        <ellipse cx="84" cy="60" rx="5" ry="3" fill="#f472b6" opacity="0.55" />
        <path d="M53 60 q7 6 14 0" stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}
