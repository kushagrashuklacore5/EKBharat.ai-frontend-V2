import type { Lang } from './lessons'

const px = (x: number) => 40 + x * 48
const py = (y: number) => 120 - y * 13
const curve = Array.from({ length: 51 }, (_, i) => { const x = i / 10; return `${px(x).toFixed(1)},${py(x * x - 5 * x + 6).toFixed(1)}` }).join(' ')

export function BookFigure({ kind, lang }: { kind: 'leaf' | 'parabola'; lang: Lang }) {
  const hi = lang === 'hi'
  if (kind === 'parabola') return (
    <svg viewBox="0 0 320 160" role="img" aria-label="y = x² − 5x + 6">
      <path d="M20 120H310M40 12V150" stroke="#8d7f66" strokeWidth="1.2" />
      {[1, 2, 3, 4, 5].map((x) => <g key={x}><path d={`M${px(x)} 117v6`} stroke="#8d7f66" /><text x={px(x)} y="143" textAnchor="middle" fontSize="11" fill="#77705f">{x}</text></g>)}
      <polyline className="vbk-draw" pathLength={1} points={curve} fill="none" stroke="#1f3474" strokeWidth="2.6" strokeLinecap="round" />
      {[2, 3].map((x) => <circle key={x} cx={px(x)} cy={120} r="5" fill="#c9772b" stroke="#fffaf0" strokeWidth="2" />)}
      <text x={px(2) + 2} y="106" textAnchor="middle" fontSize="12" fontWeight="600" fill="#a65c18">x = 2</text>
      <text x={px(3) - 2} y="106" textAnchor="middle" fontSize="12" fontWeight="600" fill="#a65c18">x = 3</text>
    </svg>
  )
  const row = (x: number, y: number, d: string, label: string, color: string, anchor: 'start' | 'end') => (
    <g><path className="vbk-draw" pathLength={1} d={d} fill="none" stroke={color} strokeWidth="2.4" markerEnd="url(#vbk-arr)" /><text x={x} y={y} textAnchor={anchor} fontSize="12.5" fontWeight="600" fill="#232842">{label}</text></g>
  )
  return (
    <svg viewBox="0 0 360 150" role="img" aria-label={hi ? 'पत्ती में प्रकाश, CO₂ और पानी जाते हैं; O₂ और ग्लूकोज़ निकलते हैं' : 'Light, CO₂ and water enter a leaf; O₂ and glucose come out'}>
      <defs><marker id="vbk-arr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 8 4 0 8z" fill="#77705f" /></marker></defs>
      <path d="M108 92C128 34 208 18 258 42C246 104 178 132 108 92Z" fill="#7fb56f" stroke="#3f7a45" strokeWidth="2" />
      <path d="M92 104C142 88 200 66 256 43M150 86l8-30M184 74l12-30M166 80l26 22M200 66l24 14" fill="none" stroke="#3f7a45" strokeWidth="1.4" />
      {row(70, 26, 'M76 24Q104 28 134 52', hi ? 'प्रकाश' : 'Light', '#dc9a2b', 'end')}
      {row(70, 74, 'M76 70Q92 70 112 78', 'CO₂', '#77705f', 'end')}
      {row(70, 128, 'M76 124Q92 122 108 108', hi ? 'पानी' : 'Water', '#3a7fb0', 'end')}
      {row(290, 46, 'M254 52Q268 46 283 43', 'O₂', '#3a7fb0', 'start')}
      {row(276, 112, 'M222 96Q246 106 269 108', hi ? 'ग्लूकोज़' : 'Glucose', '#c9772b', 'start')}
    </svg>
  )
}
