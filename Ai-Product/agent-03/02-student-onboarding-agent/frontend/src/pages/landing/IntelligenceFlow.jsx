import { useEffect, useRef, useState } from "react";
import { Brain, ClipboardList, FileInput, GitBranch, ShieldCheck } from "lucide-react";
import { useInView, useReducedMotion } from "./hooks";

/*
 * “The intelligence”: one spreadsheet column at a time travels through
 * Input → Understanding → Decision → Validation → Execution plan.
 * Content reflects the agent's real behaviour (mapping hints, mapping guard,
 * unmapped columns left for review, validation, duplicates, plan inclusion).
 */

const STATIONS = [
  { k: "input", t: "Input", Icon: FileInput },
  { k: "understand", t: "Understanding", Icon: Brain },
  { k: "decide", t: "Decision", Icon: GitBranch },
  { k: "validate", t: "Validation", Icon: ShieldCheck },
  { k: "plan", t: "Execution plan", Icon: ClipboardList },
];

const TOKENS = [
  {
    col: "Std",
    input: ["Header “Std”", "values: 7, 8"],
    understand: ["A class level", "matches mapping hint “Std”"],
    decide: ["map → className", "tone:map"],
    validate: ["Class 8-B not in LMS", "tone:warn"],
    plan: ["Included · 8-B created on approval", "tone:ok"],
  },
  {
    col: "DOB",
    input: ["Header “DOB”", "12/04/2013 · 2013-09-21"],
    understand: ["Dates, mixed formats", "day-first and ISO"],
    decide: ["map → dob · normalise", "tone:map"],
    validate: ["All dates parse ✓", "tone:ok"],
    plan: ["Included as YYYY-MM-DD", "tone:ok"],
  },
  {
    col: "Remarks",
    input: ["Header “Remarks”", "“Bus route 4”, “Transferred”"],
    understand: ["Free text", "no matching LMS field"],
    decide: ["Leave unmapped", "tone:warn"],
    validate: ["Nothing to validate", "tone:muted"],
    plan: ["Excluded · shown for review", "tone:muted"],
  },
  {
    col: "E-mail ID",
    input: ["Header “E-mail ID”", "8 addresses"],
    understand: ["Email · unique per student", "AI suggestion, guard-checked"],
    decide: ["map → email", "tone:map"],
    validate: ["1 invalid · 1 already enrolled", "tone:bad"],
    plan: ["2 rows skipped, 6 imported", "tone:ok"],
  },
];

const TONE = {
  map: "text-[#9db2ff]",
  ok: "text-[#6fd3a5]",
  warn: "text-[#e9b860]",
  bad: "text-[#f08a83]",
  muted: "text-white/45",
};

export default function IntelligenceFlow() {
  const ref = useRef(null);
  const inView = useInView(ref, "-15% 0px -15% 0px");
  const reduced = useReducedMotion();
  const [tok, setTok] = useState(0);
  const [stage, setStage] = useState(reduced ? 4 : 0);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (!inView || reduced) return undefined;
    const t = setTimeout(
      () => {
        if (stage < 4) setStage((s) => s + 1);
        else if (!manual) {
          setTok((v) => (v + 1) % TOKENS.length);
          setStage(0);
        }
      },
      stage < 4 ? 950 : 2600,
    );
    return () => clearTimeout(t);
  }, [stage, inView, reduced, manual]);

  const pick = (i) => {
    setManual(true);
    setTok(i);
    setStage(reduced ? 4 : 0);
  };
  const token = TOKENS[tok];

  return (
    <div ref={ref}>
      <div role="tablist" aria-label="Choose a column to follow" className="flex flex-wrap gap-2">
        {TOKENS.map((t, i) => (
          <button
            key={t.col}
            type="button"
            role="tab"
            aria-selected={i === tok}
            onClick={() => pick(i)}
            className={`rounded-full px-4 py-2 font-mono text-[12.5px] transition-colors ${i === tok ? "bg-white text-lp-ink" : "bg-white/[0.06] text-white/70 hover:bg-white/[0.12] hover:text-white"}`}
          >
            “{t.col}”
          </button>
        ))}
        <span className="ml-auto hidden items-center font-mono text-[11.5px] text-white/40 sm:flex">follow one column through the agent</span>
      </div>

      <div className="relative mt-8">
        {/* rail */}
        <div className="absolute left-[10%] right-[10%] top-[27px] hidden h-px bg-white/10 lg:block" aria-hidden="true">
          <div className="h-full bg-gradient-to-r from-lp-cobalt to-[#6fd3a5] transition-[width] duration-700 [transition-timing-function:var(--ease)]" style={{ width: `${(stage / 4) * 100}%` }} />
          <span
            className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_16px_4px_rgba(47,91,255,0.7)] transition-[left] duration-700 [transition-timing-function:var(--ease)]"
            style={{ left: `${(stage / 4) * 100}%` }}
          />
        </div>

        <ol className="grid gap-3 lg:grid-cols-5 lg:gap-4" aria-live="polite">
          {STATIONS.map(({ k, t, Icon }, i) => {
            const reached = i <= stage;
            const [main, sub] = token[k];
            const tone = sub?.startsWith("tone:") ? TONE[sub.slice(5)] : null;
            return (
              <li key={k} className="relative flex gap-4 lg:block">
                <span
                  className={`relative z-10 grid size-14 shrink-0 place-items-center rounded-2xl border transition-all duration-500 lg:mx-auto ${
                    reached ? "border-lp-cobalt/60 bg-lp-cobalt text-white shadow-[0_10px_30px_-8px_rgba(47,91,255,0.8)]" : "border-white/10 bg-white/[0.04] text-white/40"
                  }`}
                >
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div
                  className={`flex-1 rounded-2xl border p-4 transition-all duration-500 lg:mt-5 lg:min-h-[132px] ${reached ? "border-white/15 bg-white/[0.06]" : "border-white/[0.06] bg-white/[0.02]"}`}
                >
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/40">
                    {String(i + 1).padStart(2, "0")} · {t}
                  </p>
                  {reached ? (
                    <div key={`${tok}-${k}`} className="lp-in mt-2">
                      <p className={`text-[14.5px] font-semibold ${tone ?? "text-white"}`}>{main}</p>
                      {!tone && <p className="mt-1 font-mono text-[11.5px] leading-snug text-white/55">{sub}</p>}
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2" aria-hidden="true">
                      <span className="block h-2 w-3/4 rounded bg-white/[0.07]" />
                      <span className="block h-2 w-1/2 rounded bg-white/[0.05]" />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
