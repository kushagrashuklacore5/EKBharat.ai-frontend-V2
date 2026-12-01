import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "./hooks";

/* Interactive timeline: five phases, each with an illustrated scene. */

const INK = "#111318";
const COBALT = "#2f5bff";
const GREEN = "#1f8f5f";
const RED = "#d6453d";
const AMBER = "#c8902e";
const PAPER = "#fffdf8";
const MONO = "JetBrains Mono, ui-monospace, monospace";

const PHASES = [
  {
    t: "Upload",
    h: "Drop in the school’s own file",
    d: "Excel or CSV, exactly as the admissions desk exported it. The agent inspects the workbook’s structure and size limits before reading a single row, and keeps the file for the session with a SHA-256 checksum.",
    tools: ["list_files", "inspect_file"],
    Art: ArtUpload,
  },
  {
    t: "Understand",
    h: "Read the sheet like a person would",
    d: "Headers and a masked sample of values are compared with the LMS student schema. Personal values are masked before anything reaches the AI model.",
    tools: ["get_schema", "inspect_file"],
    Art: ArtUnderstand,
  },
  {
    t: "Map",
    h: "Match columns to LMS fields",
    d: "Exact header matches first, AI suggestions for the rest — every suggestion passes a mapping guard. School-specific columns become proposed custom fields; anything without a safe match is left for you.",
    tools: ["suggest_mappings", "propose_custom_fields"],
    Art: ArtMap,
  },
  {
    t: "Validate",
    h: "Heal, check and de-duplicate",
    d: "Names, phone numbers, dates and emails are normalised. Required fields and formats are validated, existing students are found by email, and missing classrooms are identified.",
    tools: ["heal_records", "validate_records", "detect_duplicates"],
    Art: ArtValidate,
  },
  {
    t: "Import",
    h: "Plan, approve, execute",
    d: "Everything is assembled into an execution plan and fingerprinted with SHA-256. Accounts are created only after a signed-in administrator approves that exact plan; each approval is used once.",
    tools: ["create_execution_plan", "execute_import", "generate_report"],
    Art: ArtImport,
  },
];

export default function HowItWorks() {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const ref = useRef(null);
  const inView = useInView(ref, "-25% 0px -25% 0px");
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!inView || hold || reduced) return undefined;
    const t = setTimeout(() => setI((v) => (v + 1) % PHASES.length), 5200);
    return () => clearTimeout(t);
  }, [i, inView, hold, reduced]);

  const P = PHASES[i];
  return (
    <div ref={ref} className="grid items-stretch gap-8 lg:grid-cols-[0.9fr_1.3fr] lg:gap-12">
      <ol role="tablist" aria-label="Workflow phases" className="relative" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
        <span className="absolute bottom-6 left-[19px] top-6 w-px bg-lp-ink/10" aria-hidden="true" />
        <span className="absolute left-[19px] top-6 w-px bg-lp-ink transition-[height] duration-700 [transition-timing-function:var(--ease)]" style={{ height: `calc(${(i / (PHASES.length - 1)) * 100}% - ${(i / (PHASES.length - 1)) * 48}px)` }} aria-hidden="true" />
        {PHASES.map((ph, k) => {
          const on = k === i;
          return (
            <li key={ph.t} className="relative">
              <button
                type="button"
                role="tab"
                id={`how-tab-${k}`}
                aria-selected={on}
                aria-controls="how-panel"
                onClick={() => { setI(k); setHold(true); }}
                className="group flex w-full gap-4 py-3 text-left"
              >
                <span className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full border font-mono text-[12px] font-semibold transition-all duration-500 ${on ? "border-lp-ink bg-lp-ink text-white" : k < i ? "border-lp-ink bg-lp-card text-lp-ink" : "border-lp-ink/15 bg-lp-card text-lp-faint group-hover:text-lp-ink"}`}>
                  {String(k + 1).padStart(2, "0")}
                </span>
                <span className="pt-1.5">
                  <span className={`block text-[17px] font-semibold transition-colors ${on ? "text-lp-ink" : "text-lp-muted group-hover:text-lp-ink"}`}>{ph.t}</span>
                  <span className={`grid transition-[grid-template-rows,opacity] duration-500 [transition-timing-function:var(--ease)] ${on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                    <span className="overflow-hidden">
                      <span className="block pt-1 text-[14.5px] leading-relaxed text-lp-muted">{ph.d}</span>
                      <span className="mt-2.5 flex flex-wrap gap-1.5">
                        {ph.tools.map((t) => (
                          <code key={t} className="rounded-md bg-lp-ink/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-lp-ink2">{t}()</code>
                        ))}
                      </span>
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div id="how-panel" role="tabpanel" aria-labelledby={`how-tab-${i}`} className="lp-sheet relative flex flex-col overflow-hidden !rounded-[26px]">
        <div className="lp-dots pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative flex items-center justify-between px-6 pt-5">
          <p className="font-mono text-[11.5px] uppercase tracking-[0.16em] text-lp-faint">Phase {String(i + 1).padStart(2, "0")} / 05</p>
          <div className="flex gap-1" aria-hidden="true">
            {PHASES.map((_, k) => (
              <span key={k} className={`h-1 rounded-full transition-all duration-500 ${k === i ? "w-6 bg-lp-ink" : "w-2 bg-lp-ink/15"}`} />
            ))}
          </div>
        </div>
        <h3 key={`h${i}`} className="lp-in relative px-6 pt-2 font-display text-[2rem] leading-tight text-lp-ink">{P.h}</h3>
        <div key={i} className="lp-in relative flex flex-1 items-center justify-center p-4 sm:p-6">
          <P.Art />
        </div>
      </div>
    </div>
  );
}

/* ───────── illustrations (decorative) ───────── */

function Svg({ children, label }) {
  return (
    <svg viewBox="0 0 480 300" className="h-auto w-full max-w-[540px]" role="img" aria-label={label}>
      {children}
    </svg>
  );
}

function ArtUpload() {
  return (
    <Svg label="Spreadsheets being uploaded into the agent's intake tray">
      <ellipse cx="240" cy="262" rx="170" ry="16" fill={INK} opacity="0.06" />
      {/* tray */}
      <path d="M120 210 L360 210 L340 250 L140 250 Z" fill={INK} />
      <path d="M120 210 L360 210 L352 222 L128 222 Z" fill="#2a2d35" />
      {/* sheets dropping in */}
      {[0, 1, 2].map((k) => (
        <g key={k} className="lp-float" style={{ animationDelay: `${-k * 1.4}s` }}>
          <g transform={`translate(${150 + k * 26} ${70 + k * 22}) rotate(${-8 + k * 7})`}>
            <rect width="150" height="104" rx="10" fill={PAPER} stroke={INK} strokeOpacity="0.12" />
            <rect width="150" height="22" rx="10" fill="#e2f3ea" />
            <rect y="12" width="150" height="10" fill="#e2f3ea" />
            <text x="12" y="15" fontFamily={MONO} fontSize="8.5" fill={GREEN}>{["admissions.xlsx", "class7.csv", "transport.xlsx"][k]}</text>
            {[0, 1, 2, 3].map((r) => (
              <g key={r}>
                <rect x="12" y={34 + r * 16} width={52 + ((r + k) % 3) * 10} height="6" rx="3" fill={INK} opacity="0.12" />
                <rect x="88" y={34 + r * 16} width="44" height="6" rx="3" fill={INK} opacity="0.07" />
              </g>
            ))}
          </g>
        </g>
      ))}
      {/* checksum badge */}
      <g transform="translate(330 46)">
        <rect width="124" height="34" rx="17" fill={INK} />
        <circle cx="18" cy="17" r="7" fill={GREEN} />
        <path d="M14.5 17.2 17 19.6 21.6 14.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <text x="32" y="21" fontFamily={MONO} fontSize="10" fill="#fff">sha256 ✓ safe</text>
      </g>
    </Svg>
  );
}

function ArtUnderstand() {
  const cols = [["Child Full Name", "text"], ["DOB", "date"], ["Std", "grade"], ["Parent Mobile", "phone"]];
  return (
    <Svg label="A lens scanning spreadsheet columns and labelling their data types">
      <rect x="30" y="50" width="420" height="200" rx="14" fill={PAPER} stroke={INK} strokeOpacity="0.12" />
      {cols.map(([h, t], k) => (
        <g key={h}>
          <rect x={44 + k * 101} y="64" width="94" height="30" rx="6" fill="#ebe6da" />
          <text x={52 + k * 101} y="83" fontFamily={MONO} fontSize="9.5" fontWeight="600" fill={INK}>{h}</text>
          <g className="lp-pop" style={{ animationDelay: `${0.3 + k * 0.3}s` }}>
            <rect x={44 + k * 101} y="100" width={t.length * 7 + 14} height="18" rx="9" fill={INK} />
            <text x={51 + k * 101} y="112.5" fontFamily={MONO} fontSize="9" fill="#fff">{t}</text>
          </g>
          {[0, 1, 2, 3].map((r) => (
            <rect key={r} x={50 + k * 101} y={134 + r * 26} width={40 + ((r * 3 + k * 5) % 4) * 10} height="7" rx="3.5" fill={INK} opacity="0.1" />
          ))}
        </g>
      ))}
      {/* lens */}
      <g className="lp-float">
        <circle cx="300" cy="170" r="54" fill={COBALT} fillOpacity="0.08" stroke={INK} strokeWidth="6" />
        <circle cx="300" cy="170" r="54" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" />
        <path d="M339 209 L382 252" stroke={INK} strokeWidth="12" strokeLinecap="round" />
        <text x="300" y="166" textAnchor="middle" fontFamily={MONO} fontSize="10" fill={COBALT}>masked</text>
        <text x="300" y="182" textAnchor="middle" fontFamily={MONO} fontSize="11" fontWeight="700" fill={INK}>98•••••210</text>
      </g>
    </Svg>
  );
}

function ArtMap() {
  const src = ["Child Full Name", "Std", "Blood Type", "House", "Remarks"];
  const dst = [["fullName", COBALT], ["className", COBALT], ["bloodGroup", COBALT], ["custom:house", AMBER], ["unmapped", RED]];
  const order = [0, 1, 2, 3, 4];
  return (
    <Svg label="Spreadsheet headers connected by curved lines to LMS fields; one column left unmapped">
      {src.map((s, k) => (
        <g key={s}>
          <rect x="30" y={42 + k * 46} width="140" height="32" rx="8" fill={PAPER} stroke={INK} strokeOpacity="0.15" />
          <text x="44" y={62 + k * 46} fontFamily={MONO} fontSize="10.5" fill={INK}>{s}</text>
        </g>
      ))}
      {order.map((k) => {
        const [, color] = dst[k];
        return (
          <path
            key={k}
            d={`M170 ${58 + k * 46} C 240 ${58 + k * 46}, 240 ${58 + k * 46}, 310 ${58 + k * 46}`}
            pathLength="1"
            fill="none"
            stroke={color}
            strokeWidth="2.2"
            strokeDasharray={k === 4 ? "0.03 0.03" : undefined}
            className={k === 4 ? undefined : "lp-draw"}
            style={{ animationDelay: `${0.2 + k * 0.2}s` }}
          />
        );
      })}
      {dst.map(([d, color], k) => (
        <g key={d} className="lp-pop" style={{ animationDelay: `${0.4 + k * 0.2}s` }}>
          <rect x="310" y={42 + k * 46} width="140" height="32" rx="8" fill={color} fillOpacity={k === 4 ? 0.1 : 0.12} stroke={color} strokeOpacity="0.6" strokeDasharray={k === 4 ? "4 3" : undefined} />
          <text x="324" y={62 + k * 46} fontFamily={MONO} fontSize="10.5" fontWeight="700" fill={color}>{d}</text>
        </g>
      ))}
      <g transform="translate(205 8)">
        <rect width="70" height="20" rx="10" fill={INK} />
        <text x="35" y="14" textAnchor="middle" fontFamily={MONO} fontSize="9" fill="#fff">guard ✓</text>
      </g>
    </Svg>
  );
}

function ArtValidate() {
  const rows = [["Aarav Sharma", "ok"], ["Riya Iyer", "ok"], ["Kabir Mehta", "bad"], ["Vihaan Reddy", "dup"], ["Saanvi Nair", "ok"]];
  return (
    <Svg label="A shield checking student rows: valid, invalid and duplicate">
      <path d="M380 40 L440 62 V120 C440 168 410 196 380 210 C350 196 320 168 320 120 V62 Z" fill={INK} />
      <path d="M360 122 l14 14 l26 -30" fill="none" stroke="#6fd3a5" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" className="lp-draw" pathLength="1" />
      {rows.map(([n, s], k) => {
        const color = s === "ok" ? GREEN : s === "bad" ? RED : AMBER;
        const bg = s === "ok" ? "#e2f3ea" : s === "bad" ? "#fbe6e4" : "#f6ead2";
        return (
          <g key={n} className="lp-pop" style={{ animationDelay: `${0.15 + k * 0.18}s` }}>
            <rect x="30" y={40 + k * 46} width="260" height="36" rx="10" fill={bg} />
            <circle cx="52" cy={58 + k * 46} r="9" fill={color} />
            {s === "ok" && <path d={`M47.5 ${58 + k * 46} l3 3 l5.5 -6`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />}
            {s === "bad" && <path d={`M48.5 ${54.5 + k * 46} l7 7 m0 -7 l-7 7`} stroke="#fff" strokeWidth="2" strokeLinecap="round" />}
            {s === "dup" && <rect x="48" y={54 + k * 46} width="8" height="8" rx="1.5" fill="none" stroke="#fff" strokeWidth="1.8" />}
            <text x="70" y={62 + k * 46} fontFamily={MONO} fontSize="11" fill={INK}>{n}</text>
            <text x="278" y={62 + k * 46} textAnchor="end" fontFamily={MONO} fontSize="9.5" fill={color}>{s === "ok" ? "valid" : s === "bad" ? "invalid email" : "already enrolled"}</text>
          </g>
        );
      })}
      <text x="380" y="240" textAnchor="middle" fontFamily={MONO} fontSize="10" fill={INK} opacity="0.6">validated before execution</text>
    </Svg>
  );
}

function ArtImport() {
  return (
    <Svg label="An execution plan fingerprinted, locked by administrator approval, then students entering classrooms">
      {/* plan doc */}
      <g className="lp-pop">
        <rect x="24" y="60" width="128" height="164" rx="12" fill={PAPER} stroke={INK} strokeOpacity="0.15" />
        <text x="38" y="84" fontFamily={MONO} fontSize="10" fontWeight="700" fill={INK}>execution plan</text>
        {[0, 1, 2, 3, 4].map((r) => (
          <rect key={r} x="38" y={98 + r * 16} width={70 + ((r * 13) % 30)} height="6" rx="3" fill={INK} opacity="0.12" />
        ))}
        <rect x="38" y="186" width="100" height="22" rx="6" fill="#e7ecff" />
        <text x="46" y="201" fontFamily={MONO} fontSize="9" fill={COBALT}>sha256 3f9a…c21e</text>
      </g>
      <path d="M156 142 H196" stroke={INK} strokeWidth="2" className="lp-dash" />
      {/* lock */}
      <g className="lp-pop" style={{ animationDelay: ".3s" }}>
        <rect x="200" y="112" width="80" height="70" rx="14" fill={AMBER} />
        <path d="M218 112 V98 a22 22 0 0 1 44 0 V112" fill="none" stroke={AMBER} strokeWidth="9" />
        <circle cx="240" cy="142" r="8" fill="#fff" />
        <rect x="237" y="146" width="6" height="16" rx="3" fill="#fff" />
        <text x="240" y="204" textAnchor="middle" fontFamily={MONO} fontSize="9.5" fill={INK}>admin approves</text>
      </g>
      <path d="M284 142 H322" stroke={INK} strokeWidth="2" className="lp-dash" />
      {/* classroom building */}
      <g className="lp-pop" style={{ animationDelay: ".6s" }}>
        <path d="M330 104 L392 70 L454 104 Z" fill={INK} />
        <rect x="336" y="104" width="112" height="110" fill={PAPER} stroke={INK} strokeOpacity="0.15" />
        {[0, 1, 2].map((c) => (
          <rect key={c} x={346 + c * 34} y="116" width="24" height="26" rx="3" fill="#e7ecff" />
        ))}
        <rect x="378" y="170" width="28" height="44" rx="3" fill={INK} />
        <text x="392" y="98" textAnchor="middle" fontFamily={MONO} fontSize="9" fill="#fff">8-B</text>
      </g>
      {/* students walking in */}
      {[0, 1, 2, 3].map((k) => (
        <g key={k} className="lp-float" style={{ animationDelay: `${-k * 0.8}s` }}>
          <circle cx={338 + k * 30} cy="242" r="8" fill={k % 2 ? COBALT : GREEN} />
          <rect x={331 + k * 30} y="252" width="14" height="16" rx="6" fill={k % 2 ? COBALT : GREEN} opacity="0.8" />
        </g>
      ))}
    </Svg>
  );
}
