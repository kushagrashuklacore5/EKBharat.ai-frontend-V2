import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  FileSpreadsheet,
  Fingerprint,
  FlaskConical,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import { COLUMNS, EXISTING_CLASSES, EXISTING_RECORD, NEW_CLASSES, ROWS, SAMPLE_FILE, counts, planPayload, sha256Hex } from "./demoData";

/* ════════════════════════════════════════════════════════════════════════
   PUBLIC DEMO — SIMULATION MODE.
   Everything here runs in the browser with fictional data. It never calls
   the API, never touches the database and never imports anything.
   ════════════════════════════════════════════════════════════════════════ */

const C = counts();

const STAGES = [
  { t: "Upload spreadsheet", tools: ["list_files", "inspect_file"], say: `I’ve received ${SAMPLE_FILE.name}. Checking its structure before I read any rows.` },
  { t: "AI understands columns", tools: ["get_schema", "inspect_file"], say: "Reading the headers and a masked sample of values to work out what each column holds." },
  { t: "Intelligent column mapping", tools: ["suggest_mappings", "propose_custom_fields", "get_unmapped_columns"], say: "7 columns map to LMS fields. “House” can become a custom field. “Remarks” has no safe match, so I’m leaving it for you." },
  { t: "Validation & healing", tools: ["heal_records", "validate_records"], say: `I normalised ${C.healed} values. One email address is invalid, so that row will be left out and reported.` },
  { t: "Duplicate detection", tools: ["detect_duplicates"], say: "Vihaan Reddy already has an account. I’ll skip that row instead of creating a second one." },
  { t: "Classroom preparation", tools: ["auto_resolve_classrooms", "list_classrooms"], say: "Class 8-B doesn’t exist yet. I can create it — but only once you approve." },
  { t: "Secure execution plan", tools: ["create_execution_plan"], say: `Here’s the plan: ${C.willImport} students in, ${C.total - C.willImport} skipped. It’s fingerprinted with SHA-256 so your approval applies to exactly this plan.` },
  { t: "Human approval", tools: ["approval"], say: "Over to you. Nothing has been written — I’m waiting for an administrator’s decision." },
  { t: "Onboarding report", tools: ["execute_import", "generate_report"], say: `Done (simulated): ${C.willImport} students onboarded, ${C.total - C.willImport} skipped, class 8-B created.` },
];

export default function DemoSimulator() {
  const [s, setS] = useState(0);
  const [uploaded, setUploaded] = useState(false);
  const [approved, setApproved] = useState(false);
  const [auto, setAuto] = useState(false);
  const root = useRef(null);
  const rail = useRef(null);

  // keep the current stage visible in the horizontal stage strip (phones/tablets)
  useEffect(() => {
    const ol = rail.current;
    const btn = ol?.children[s];
    if (!ol || !btn || ol.scrollWidth <= ol.clientWidth) return;
    ol.scrollTo({ left: Math.max(0, btn.offsetLeft - 16), behavior: "smooth" });
  }, [s]);

  const canNext = s < STAGES.length - 1 && !(s === 7 && !approved);
  const next = () => {
    if (s === 0 && !uploaded) setUploaded(true);
    if (canNext) setS((v) => v + 1);
  };
  const prev = () => setS((v) => Math.max(0, v - 1));
  const replay = () => {
    setUploaded(false);
    setApproved(false);
    setAuto(false);
    setS(0);
  };
  const go = (i) => {
    if (i > 7 && !approved) return; // the report only exists after approval
    if (i > 0) setUploaded(true);
    setS(i);
  };

  // autoplay pauses at the approval step — that one is always a human decision
  useEffect(() => {
    if (!auto) return undefined;
    if (s === 7 && !approved) return undefined;
    if (s === STAGES.length - 1) { setAuto(false); return undefined; }
    const t = setTimeout(next, s === 0 && !uploaded ? 1200 : 5200);
    return () => clearTimeout(t);
  });

  const onKey = (e) => {
    if (e.target.closest("input,button,label")) return;
    if (e.key === "ArrowRight") next();
    if (e.key === "ArrowLeft") prev();
  };

  return (
    <div ref={root} onKeyDown={onKey} className="lp-sheet overflow-hidden !rounded-[26px] shadow-[0_50px_100px_-50px_rgba(17,19,24,0.55)]">
      {/* window chrome */}
      <div className="flex flex-wrap items-center gap-3 border-b border-lp-ink/[0.08] bg-lp-paper/60 px-4 py-3 sm:px-5">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-3 rounded-full bg-[#ff5f57]/80" />
          <span className="size-3 rounded-full bg-[#febc2e]/80" />
          <span className="size-3 rounded-full bg-[#28c840]/80" />
        </span>
        <span className="font-mono text-[12px] text-lp-muted">Onboarding workspace</span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[250px_minmax(0,1fr)]">
        {/* stage list */}
        <nav aria-label="Demo stages" className="min-w-0 border-b border-lp-ink/[0.08] lg:border-b-0 lg:border-r">
          <ol ref={rail} className="relative flex gap-1.5 overflow-x-auto p-3 lg:flex-col lg:gap-0.5 lg:p-4">
            {STAGES.map((st, i) => {
              const done = i < s;
              const cur = i === s;
              const locked = i > 7 && !approved;
              return (
                <li key={st.t} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => go(i)}
                    disabled={locked}
                    aria-current={cur ? "step" : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      cur ? "bg-lp-ink text-white" : "text-lp-ink2 hover:bg-lp-ink/[0.05]"
                    }`}
                  >
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-full font-mono text-[10.5px] ${
                        cur ? "bg-white text-lp-ink" : done ? "bg-lp-green text-white" : i === 7 ? "bg-lp-amberSoft text-[#8a5f14]" : "bg-lp-ink/[0.07] text-lp-muted"
                      }`}
                    >
                      {done ? <Check size={12} strokeWidth={3} /> : i === 7 ? <Lock size={11} /> : i + 1}
                    </span>
                    <span className="whitespace-nowrap lg:whitespace-normal">{st.t}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="flex min-w-0 flex-col">
          {/* agent narration */}
          <div className="flex items-start gap-3 border-b border-lp-ink/[0.08] px-4 py-4 sm:px-6">
            <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-lp-ink">
              <span className="size-3 rounded-full bg-lp-cobalt shadow-[0_0_12px_rgba(47,91,255,0.9)]" />
            </span>
            <div className="min-w-0">
              <p key={s} className="lp-in text-[14.5px] leading-relaxed text-lp-ink" aria-live="polite">
                {STAGES[s].say}
              </p>
              <p className="mt-1.5 flex flex-wrap gap-1.5">
                {STAGES[s].tools.map((t) =>
                  t === "approval" ? (
                    <span key={t} className="rounded-md bg-lp-amberSoft px-1.5 py-0.5 font-mono text-[11px] text-[#8a5f14]">human decision</span>
                  ) : (
                    <code key={t} className="rounded-md bg-lp-cobaltSoft px-1.5 py-0.5 font-mono text-[11px] text-lp-cobalt">{t}()</code>
                  ),
                )}
              </p>
            </div>
          </div>

          {/* stage view */}
          <div key={s} className="lp-in min-h-[460px] flex-1 p-4 sm:p-6">
            {s === 0 && <UploadView uploaded={uploaded} onUpload={() => setUploaded(true)} />}
            {s === 1 && <UnderstandView />}
            {s === 2 && <MappingView />}
            {s === 3 && <ValidateView />}
            {s === 4 && <DuplicateView />}
            {s === 5 && <ClassroomView />}
            {s === 6 && <PlanView />}
            {s === 7 && <ApprovalView approved={approved} onApprove={() => setApproved(true)} />}
            {s === 8 && <ReportView />}
          </div>

          {/* controls */}
          <div className="flex flex-wrap items-center gap-2 border-t border-lp-ink/[0.08] bg-lp-paper/50 px-4 py-3 sm:px-6">
            <button type="button" onClick={prev} disabled={s === 0} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[14px] font-semibold text-lp-ink2 transition-colors hover:bg-lp-ink/[0.06] disabled:opacity-35">
              <ArrowLeft size={16} aria-hidden="true" /> Previous
            </button>
            <button type="button" onClick={replay} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[14px] font-semibold text-lp-ink2 transition-colors hover:bg-lp-ink/[0.06]">
              <RotateCcw size={15} aria-hidden="true" /> Replay
            </button>
            <button
              type="button"
              onClick={() => setAuto((a) => !a)}
              aria-pressed={auto}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[14px] font-semibold text-lp-ink2 transition-colors hover:bg-lp-ink/[0.06]"
            >
              {auto ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />} {auto ? "Pause" : "Autoplay"}
            </button>
            <span className="ml-auto hidden font-mono text-[12px] text-lp-faint sm:inline">
              {s + 1} / {STAGES.length}
            </span>
            <div className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-lp-ink/[0.08] sm:block" aria-hidden="true">
              <div className="h-full rounded-full bg-lp-ink transition-[width] duration-500" style={{ width: `${((s + 1) / STAGES.length) * 100}%` }} />
            </div>
            <button
              type="button"
              onClick={next}
              disabled={!canNext}
              className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-xl bg-lp-ink px-4 text-[14px] font-semibold text-white transition-colors hover:bg-lp-cobalt disabled:bg-lp-ink/30 sm:ml-2"
            >
              {s === 7 && !approved ? "Approve to continue" : s === STAGES.length - 1 ? "Complete" : "Next"} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── stage views ───────────────────────── */

function SheetTable({ highlightCol = -1, render, rowClass }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-lp-ink/10" tabIndex={0} aria-label="Sample spreadsheet (scrollable)">
      <table className="w-full min-w-[860px] border-collapse text-left">
        <thead>
          <tr className="bg-lp-paper">
            <th scope="col" className="w-8 px-2 py-2 font-mono text-[10.5px] font-normal text-lp-faint">#</th>
            {COLUMNS.map((c, i) => (
              <th key={c.h} scope="col" className={`px-2 py-2 align-top transition-colors duration-300 ${i === highlightCol ? "bg-lp-cobaltSoft" : ""}`}>
                {render?.header ? render.header(c, i) : <span className="whitespace-nowrap text-[12px] font-semibold text-lp-ink">{c.h}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r, ri) => (
            <tr key={r.cells[0]} className={`border-t border-lp-ink/[0.06] transition-colors duration-500 ${rowClass ? rowClass(r) : ""}`}>
              <td className="px-2 py-2 font-mono text-[11px] text-lp-faint">{render?.lead ? render.lead(r, ri) : ri + 1}</td>
              {r.cells.map((v, ci) => (
                <td key={ci} className={`whitespace-nowrap px-2 py-2 font-mono text-[11.5px] text-lp-ink2 transition-colors duration-300 ${ci === highlightCol ? "bg-lp-cobaltSoft/60" : ""}`}>
                  {render?.cell ? render.cell(v, r, ci) : v || <span className="text-lp-faint">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UploadView({ uploaded, onUpload }) {
  const [pct, setPct] = useState(uploaded ? 100 : 0);
  useEffect(() => {
    if (!uploaded) return undefined;
    if (pct >= 100) return undefined;
    const t = setTimeout(() => setPct((p) => Math.min(100, p + 9)), 60);
    return () => clearTimeout(t);
  }, [uploaded, pct]);
  return (
    <div className="grid items-center gap-6 lg:grid-cols-[1.1fr_1fr]">
      <button
        type="button"
        onClick={onUpload}
        disabled={uploaded}
        className={`group relative grid h-64 place-items-center rounded-2xl border-2 border-dashed transition-colors ${
          uploaded ? "border-lp-green/50 bg-lp-greenSoft/40" : "border-lp-ink/20 bg-lp-paper/60 hover:border-lp-cobalt hover:bg-lp-cobaltSoft/40"
        }`}
      >
        {uploaded ? (
          <div className="lp-pop flex items-center gap-3 rounded-2xl bg-lp-card px-5 py-4 shadow-[0_18px_36px_-18px_rgba(17,19,24,0.45)]">
            <span className="grid size-11 place-items-center rounded-xl bg-lp-greenSoft text-lp-green">
              <FileSpreadsheet size={22} aria-hidden="true" />
            </span>
            <span className="text-left">
              <span className="block text-[14px] font-semibold text-lp-ink">{SAMPLE_FILE.name}</span>
              <span className="block font-mono text-[11.5px] text-lp-muted">
                {SAMPLE_FILE.size} · {SAMPLE_FILE.rows} rows · {COLUMNS.length} columns
              </span>
            </span>
          </div>
        ) : (
          <span className="flex flex-col items-center text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-lp-ink text-white transition-transform group-hover:-translate-y-1">
              <UploadCloud size={24} aria-hidden="true" />
            </span>
            <span className="mt-4 text-[15px] font-semibold text-lp-ink">Use the sample spreadsheet</span>
            <span className="mt-1 text-[13px] text-lp-muted">Fictional admissions file · Excel or CSV in the real product</span>
          </span>
        )}
      </button>
      <div className="space-y-3">
        {[
          ["Workbook structure inspected", 30],
          ["File size and row limits checked", 60],
          ["Stored for this session with a SHA-256 checksum", 100],
        ].map(([label, at]) => {
          const done = uploaded && pct >= at;
          return (
            <div key={label} className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors duration-300 ${done ? "border-lp-green/30 bg-lp-greenSoft/50" : "border-lp-ink/10"}`}>
              <span className={`grid size-6 place-items-center rounded-full ${done ? "bg-lp-green text-white" : "bg-lp-ink/[0.07] text-lp-faint"}`}>
                {done ? <Check size={13} strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-current" />}
              </span>
              <span className={`text-[13.5px] ${done ? "text-lp-ink" : "text-lp-muted"}`}>{label}</span>
            </div>
          );
        })}
        <div className="h-1.5 overflow-hidden rounded-full bg-lp-ink/[0.07]">
          <div className="h-full rounded-full bg-gradient-to-r from-lp-cobalt to-lp-green transition-[width] duration-100" style={{ width: `${pct}%` }} />
        </div>
        <p className="font-mono text-[11.5px] text-lp-faint">{uploaded ? (pct < 100 ? "inspecting…" : "ready — press Next") : "click the drop zone, or press Next"}</p>
      </div>
    </div>
  );
}

function UnderstandView() {
  const [col, setCol] = useState(0);
  const [seen, setSeen] = useState(0);
  useEffect(() => {
    if (seen > COLUMNS.length) return undefined;
    const t = setTimeout(() => {
      setSeen((v) => v + 1);
      setCol((c) => Math.min(c + 1, COLUMNS.length));
    }, 420);
    return () => clearTimeout(t);
  }, [seen]);
  return (
    <div className="space-y-4">
      <SheetTable
        highlightCol={col < COLUMNS.length ? col : -1}
        render={{
          header: (c, i) => (
            <span className="block">
              <span className="block whitespace-nowrap text-[12px] font-semibold text-lp-ink">{c.h}</span>
              <span className={`mt-1 inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-normal transition-opacity duration-300 ${i < seen ? "bg-lp-ink text-white opacity-100" : "opacity-0"}`}>{c.type}</span>
            </span>
          ),
        }}
      />
      <p className="flex items-center gap-2 font-mono text-[12px] text-lp-muted">
        <Sparkles size={14} className="text-lp-cobalt" aria-hidden="true" />
        {seen < COLUMNS.length ? `analysing column ${Math.min(seen + 1, COLUMNS.length)} of ${COLUMNS.length}…` : "all 9 columns understood · sample values are masked before reaching the model"}
      </p>
    </div>
  );
}

const TARGET_ORDER = ["fullName", "email", "phone", "dob", "className", "section", "bloodGroup", "custom:house"];
const ROW_H = 44;

function MappingView() {
  const [hover, setHover] = useState(null);
  const y = (i) => i * ROW_H + ROW_H / 2 - 4;
  const info = hover != null ? COLUMNS[hover] : null;
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_270px]">
      <div className="grid grid-cols-[1fr_56px_1fr] sm:grid-cols-[1fr_110px_1fr]">
        <ul>
          {COLUMNS.map((c, i) => (
            <li key={c.h} style={{ height: ROW_H }}>
              <button
                type="button"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => setHover(i)}
                className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-left font-mono text-[12px] transition-colors ${
                  hover === i ? "border-lp-ink bg-lp-ink text-white" : "border-lp-ink/10 bg-lp-card text-lp-ink hover:border-lp-ink/30"
                }`}
              >
                <span className="truncate">{c.h}</span>
                <span className={`ml-2 size-1.5 shrink-0 rounded-full ${c.kind === "std" ? "bg-lp-cobalt" : c.kind === "custom" ? "bg-lp-amber" : "bg-lp-red"}`} />
              </button>
            </li>
          ))}
        </ul>
        <svg viewBox={`0 0 110 ${COLUMNS.length * ROW_H}`} preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
          {COLUMNS.map((c, i) => {
            const ti = c.to ? TARGET_ORDER.indexOf(c.to) : 8;
            const color = c.kind === "std" ? "#2f5bff" : c.kind === "custom" ? "#c8902e" : "#d6453d";
            const on = hover === null || hover === i;
            return (
              <path
                key={c.h}
                d={`M 0 ${y(i)} C 55 ${y(i)}, 55 ${y(ti)}, 110 ${y(ti)}`}
                pathLength="1"
                fill="none"
                stroke={color}
                strokeWidth={hover === i ? 2.4 : 1.5}
                strokeOpacity={on ? 0.9 : 0.15}
                strokeDasharray={c.kind === "unmapped" ? "0.03 0.03" : undefined}
                vectorEffect="non-scaling-stroke"
                className={c.kind === "unmapped" ? undefined : "lp-draw"}
                style={{ animationDelay: `${0.1 + i * 0.12}s`, transition: "stroke-opacity .3s" }}
              />
            );
          })}
        </svg>
        <ul>
          {TARGET_ORDER.map((t, i) => {
            const src = COLUMNS.findIndex((c) => c.to === t);
            const custom = t.startsWith("custom:");
            return (
              <li key={t} style={{ height: ROW_H }}>
                <span
                  className={`lp-pop flex h-9 items-center justify-between rounded-lg px-3 font-mono text-[12px] font-semibold transition-all ${
                    custom ? "bg-lp-amberSoft text-[#8a5f14]" : "bg-lp-cobaltSoft text-lp-cobalt"
                  } ${hover === src ? "ring-2 ring-lp-ink" : ""}`}
                  style={{ animationDelay: `${0.2 + i * 0.1}s` }}
                >
                  <span className="truncate">{t}</span>
                  {custom && <span className="ml-2 hidden font-sans text-[10px] font-medium sm:inline">new field</span>}
                </span>
              </li>
            );
          })}
          <li style={{ height: ROW_H }}>
            <span className={`flex h-9 items-center rounded-lg border border-dashed border-lp-red/50 bg-lp-redSoft/60 px-3 font-mono text-[12px] text-lp-red ${hover === 8 ? "ring-2 ring-lp-ink" : ""}`}>unmapped</span>
          </li>
        </ul>
      </div>

      <aside className="rounded-2xl bg-lp-paper/70 p-5">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ["mapped", 7, "text-lp-cobalt"],
            ["custom", 1, "text-lp-amber"],
            ["unmapped", 1, "text-lp-red"],
          ].map(([k, v, tone]) => (
            <div key={k} className="rounded-xl bg-lp-card py-2.5">
              <p className={`font-mono text-xl font-semibold ${tone}`}>{v}</p>
              <p className="text-[11px] text-lp-muted">{k}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 min-h-[110px] rounded-xl border border-lp-ink/10 bg-lp-card p-4">
          {info ? (
            <div key={hover} className="lp-in">
              <p className="font-mono text-[11px] uppercase tracking-wider text-lp-faint">why this mapping</p>
              <p className="mt-1.5 font-mono text-[13px] text-lp-ink">
                {info.h} <span className="text-lp-faint">→</span> {info.to ?? "—"}
              </p>
              <p className="mt-1.5 text-[13px] leading-snug text-lp-muted">{info.how}</p>
            </div>
          ) : (
            <p className="text-[13px] leading-snug text-lp-muted">Hover or tap a source column to see how the agent decided.</p>
          )}
        </div>
      </aside>
    </div>
  );
}

function ValidateView() {
  const [orig, setOrig] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[
          [`${C.healed} values normalised`, "bg-lp-greenSoft text-lp-green"],
          [`${C.invalid} invalid row`, "bg-lp-redSoft text-lp-red"],
          [`${C.total - C.invalid} rows valid`, "bg-lp-ink/[0.06] text-lp-ink2"],
        ].map(([t, cls]) => (
          <span key={t} className={`rounded-full px-3 py-1 font-mono text-[12px] ${cls}`}>{t}</span>
        ))}
        <label className="ml-auto inline-flex cursor-pointer items-center gap-2 text-[13px] text-lp-ink2">
          <input type="checkbox" className="peer sr-only" checked={orig} onChange={(e) => setOrig(e.target.checked)} />
          <span className="relative h-6 w-10 rounded-full bg-lp-ink/15 transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-lp-ink peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-lp-cobalt" />
          Show original values
        </label>
      </div>
      <SheetTable
        rowClass={(r) => (r.status === "invalid" ? "bg-lp-redSoft/70" : "")}
        render={{
          lead: (r) => (r.status === "invalid" ? <X size={13} className="text-lp-red" aria-label="invalid" /> : <Check size={13} className="text-lp-green" aria-label="valid" />),
          cell: (v, r, ci) => {
            const healed = r.healed?.[ci];
            if (healed && !orig) return <span className="rounded bg-lp-greenSoft px-1 text-lp-green" title={`was “${v}”`}>{healed}</span>;
            if (healed && orig) return <span className="rounded bg-lp-redSoft/70 px-1 text-lp-red">{v}</span>;
            if (r.status === "invalid" && ci === 6) return <span className="text-lp-red underline decoration-dotted underline-offset-2" title={r.issue}>{v}</span>;
            return v || <span className="text-lp-faint">—</span>;
          },
        }}
      />
      <p className="flex items-center gap-2 text-[13px] text-lp-muted">
        <CircleAlert size={14} className="text-lp-red" aria-hidden="true" /> Kabir Mehta: {ROWS[2].issue}. Row excluded from the plan and reported.
      </p>
    </div>
  );
}

function DuplicateView() {
  const row = ROWS.find((r) => r.status === "duplicate");
  return (
    <div className="mx-auto max-w-3xl">
      <div className="grid items-center gap-4 md:grid-cols-[1fr_90px_1fr]">
        <div className="lp-pop rounded-2xl border border-lp-ink/10 bg-lp-card p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-lp-faint">In this spreadsheet · row 5</p>
          <p className="mt-2 text-[17px] font-semibold text-lp-ink">{row.cells[0]}</p>
          <dl className="mt-3 space-y-1.5 font-mono text-[12px]">
            <div className="flex justify-between gap-2"><dt className="text-lp-faint">email</dt><dd className="rounded bg-lp-amberSoft px-1 text-[#8a5f14]">{row.cells[6]}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-lp-faint">class</dt><dd className="text-lp-ink2">{row.cells[2]}-{row.cells[3]}</dd></div>
          </dl>
        </div>
        <div className="flex flex-col items-center gap-1 text-center" aria-hidden="true">
          <svg viewBox="0 0 90 20" className="w-full">
            <path d="M0 10 H90" stroke="#c8902e" strokeWidth="2" className="lp-dash" />
          </svg>
          <span className="rounded-full bg-lp-amber px-2.5 py-1 font-mono text-[10.5px] font-semibold text-white">email match</span>
        </div>
        <div className="lp-pop rounded-2xl border border-lp-amber/40 bg-lp-amberSoft/60 p-5" style={{ animationDelay: ".15s" }}>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#8a5f14]">Already in the LMS</p>
          <p className="mt-2 text-[17px] font-semibold text-lp-ink">{EXISTING_RECORD.fullName}</p>
          <dl className="mt-3 space-y-1.5 font-mono text-[12px]">
            <div className="flex justify-between gap-2"><dt className="text-lp-faint">email</dt><dd className="rounded bg-lp-amber/20 px-1 text-[#8a5f14]">{EXISTING_RECORD.email}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-lp-faint">enrolled</dt><dd className="text-lp-ink2">{EXISTING_RECORD.enrolled}</dd></div>
          </dl>
        </div>
      </div>
      <div className="lp-pop mt-6 flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-lp-ink px-5 py-4 text-white" style={{ animationDelay: ".35s" }}>
        <ShieldCheck size={18} className="text-[#6fd3a5]" aria-hidden="true" />
        <span className="text-[14px] font-semibold">Decision: skip this row — no second account is created.</span>
        <span className="font-mono text-[11.5px] text-white/60">also checked: repeated rows inside the file (none)</span>
      </div>
    </div>
  );
}

function ClassroomView() {
  const needed = useMemo(() => {
    const m = {};
    ROWS.filter((r) => r.status === "ok").forEach((r) => {
      const k = `${r.cells[2]}-${r.cells[3]}`;
      m[k] = (m[k] || 0) + 1;
    });
    return m;
  }, []);
  const all = [...EXISTING_CLASSES, ...NEW_CLASSES];
  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-3">
        {all.map((c, i) => {
          const isNew = NEW_CLASSES.includes(c);
          const n = needed[c] || 0;
          return (
            <div
              key={c}
              className={`lp-pop relative rounded-2xl p-4 ${isNew ? "border-2 border-dashed border-lp-cobalt/60 bg-lp-cobaltSoft/50" : "border border-lp-ink/10 bg-lp-card"}`}
              style={{ animationDelay: `${i * 0.07}s` }}
            >
              <p className={`font-mono text-[18px] font-semibold ${isNew ? "text-lp-cobalt" : "text-lp-ink"}`}>{c}</p>
              <p className="mt-1 text-[12px] text-lp-muted">{n ? `${n} incoming` : "no change"}</p>
              <div className="mt-3 flex gap-1" aria-hidden="true">
                {Array.from({ length: n }, (_, k) => (
                  <span key={k} className={`size-2.5 rounded-full ${isNew ? "bg-lp-cobalt" : "bg-lp-ink/70"}`} />
                ))}
              </div>
              {isNew && <span className="absolute -right-2 -top-2 rounded-full bg-lp-cobalt px-2 py-0.5 font-mono text-[10px] font-semibold text-white">missing</span>}
            </div>
          );
        })}
      </div>
      <div className="space-y-3">
        <div className="rounded-2xl bg-lp-paper/70 p-5">
          <p className="text-[14.5px] font-semibold text-lp-ink">1 classroom to create</p>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-lp-muted">
            Two incoming students belong to <b className="font-mono text-lp-cobalt">8-B</b>, which doesn’t exist yet. The agent checks before creating anything, and creating it needs approval.
          </p>
        </div>
        <div className="rounded-2xl border border-lp-ink/10 p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-lp-faint">custom field</p>
          <p className="mt-1.5 text-[13.5px] text-lp-ink">
            <b className="font-mono">House</b> will be stored as <span className="font-mono text-[#8a5f14]">custom:house</span> and recognised automatically next time.
          </p>
        </div>
      </div>
    </div>
  );
}

function HashGrid({ hex, dim = false }) {
  const cells = (hex || "0".repeat(64)).slice(0, 64).split("");
  return (
    <div className="grid grid-cols-16 gap-[3px]" style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }} aria-hidden="true">
      {cells.map((h, i) => {
        const v = parseInt(h, 16);
        return (
          <span
            key={i}
            className="aspect-square rounded-[3px] transition-colors duration-500"
            style={{ background: dim ? "rgba(17,19,24,0.08)" : v > 11 ? "#111318" : v > 7 ? "#2f5bff" : v > 3 ? "#9db2ff" : "#e7ecff" }}
          />
        );
      })}
    </div>
  );
}

function PlanView() {
  const [hash, setHash] = useState("");
  const [tampered, setTampered] = useState("");
  useEffect(() => {
    sha256Hex(planPayload()).then(setHash);
  }, []);
  const tamper = async () => {
    const changed = planPayload().replace("Aarav Sharma", "Aarav Sharma ");
    setTampered(await sha256Hex(changed));
  };
  const short = (h) => (h ? `${h.slice(0, 12)}…${h.slice(-8)}` : "computing…");
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {[
            ["Will import", C.willImport, "text-lp-green"],
            ["Skipped", C.total - C.willImport, "text-lp-amber"],
            ["New classroom", 1, "text-lp-cobalt"],
            ["New custom field", 1, "text-[#8a5f14]"],
          ].map(([k, v, tone], i) => (
            <div key={k} className="lp-pop rounded-2xl border border-lp-ink/10 bg-lp-card p-4" style={{ animationDelay: `${i * 0.08}s` }}>
              <p className={`font-mono text-2xl font-semibold ${tone}`}>{v}</p>
              <p className="text-[12.5px] text-lp-muted">{k}</p>
            </div>
          ))}
        </div>
        <pre className="max-h-40 overflow-auto rounded-2xl bg-lp-night p-4 font-mono text-[11px] leading-relaxed text-white/75">{JSON.stringify(JSON.parse(planPayload()), null, 2).slice(0, 520)}…</pre>
      </div>
      <div className="rounded-2xl bg-lp-night p-5 text-white">
        <p className="flex items-center gap-2 text-[14px] font-semibold">
          <Fingerprint size={17} className="text-[#9db2ff]" aria-hidden="true" /> Plan fingerprint · SHA-256
        </p>
        <p className="mt-1 text-[12.5px] text-white/55">Covers the rows, mappings and import count. Computed live in your browser.</p>
        <div className="mt-4 rounded-xl bg-white p-3">
          <HashGrid hex={hash} />
        </div>
        <p className="mt-3 break-all font-mono text-[11.5px] text-[#9db2ff]">{hash || "computing…"}</p>
        <div className="mt-4 rounded-xl border border-white/10 p-4">
          <p className="text-[13px] font-semibold">Try it: change one character</p>
          <p className="mt-1 text-[12.5px] text-white/55">Add a single space to one student’s name and the fingerprint changes completely — an approval for the original plan wouldn’t match.</p>
          {tampered ? (
            <div className="lp-in mt-3 space-y-1.5 font-mono text-[11.5px]">
              <p><span className="text-white/45">original </span><span className="text-[#6fd3a5]">{short(hash)}</span></p>
              <p><span className="text-white/45">changed  </span><span className="text-[#f08a83]">{short(tampered)}</span></p>
              <p className="flex items-center gap-1.5 pt-1 text-[#f08a83]"><X size={13} aria-hidden="true" /> fingerprints differ — approval would be rejected</p>
            </div>
          ) : (
            <button type="button" onClick={tamper} className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-[13px] font-semibold transition-colors hover:bg-white/20">
              Change “Aarav Sharma” → “Aarav Sharma␠”
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ApprovalView({ approved, onApprove }) {
  const [reviewed, setReviewed] = useState(approved);
  const [hash, setHash] = useState("");
  useEffect(() => {
    sha256Hex(planPayload()).then(setHash);
  }, []);
  return (
    <div className="mx-auto max-w-2xl">
      <div className={`rounded-3xl border-2 p-6 transition-colors duration-500 sm:p-8 ${approved ? "border-lp-green/50 bg-lp-greenSoft/40" : "border-lp-amber/50 bg-lp-amberSoft/40"}`}>
        <div className="flex items-center gap-3">
          <span className={`grid size-12 place-items-center rounded-2xl ${approved ? "bg-lp-green" : "bg-lp-amber"} text-white transition-colors duration-500`}>
            {approved ? <ShieldCheck size={22} aria-hidden="true" /> : <Lock size={20} aria-hidden="true" />}
          </span>
          <div>
            <p className="text-[18px] font-semibold text-lp-ink">{approved ? "Plan approved" : "Approve this execution plan?"}</p>
            <p className="font-mono text-[12px] text-lp-muted">fingerprint {hash ? `${hash.slice(0, 10)}…${hash.slice(-6)}` : "…"} · v1</p>
          </div>
        </div>
        <ul className="mt-5 grid gap-2 text-[13.5px] text-lp-ink2 sm:grid-cols-2">
          {[`Create ${C.willImport} student accounts`, "Create classroom 8-B", "Add custom field “House”", `Skip ${C.total - C.willImport} flagged rows`].map((t) => (
            <li key={t} className="flex items-center gap-2"><Check size={14} className="text-lp-green" aria-hidden="true" />{t}</li>
          ))}
        </ul>
        {!approved ? (
          <div className="mt-6 space-y-4">
            <label className="flex cursor-pointer items-start gap-3 text-[13.5px] text-lp-ink2">
              <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} className="mt-0.5 size-4 accent-lp-ink" />
              I’ve reviewed the mapping, validation results and plan.
            </label>
            <button
              type="button"
              onClick={onApprove}
              disabled={!reviewed}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-lp-ink text-[15px] font-semibold text-white transition-colors hover:bg-lp-green disabled:cursor-not-allowed disabled:bg-lp-ink/30"
            >
              <Lock size={16} aria-hidden="true" /> Approve plan (simulated)
            </button>
            <p className="text-center text-[12px] text-lp-muted">In the live product, only a signed-in administrator can approve, and each approval is used once.</p>
          </div>
        ) : (
          <p className="lp-in mt-6 flex items-center gap-2 rounded-xl bg-lp-card px-4 py-3 text-[13.5px] text-lp-ink" role="status">
            <Check size={16} className="text-lp-green" aria-hidden="true" /> Approval recorded against this fingerprint. Press <b>Next</b> to run the (simulated) import.
          </p>
        )}
      </div>
    </div>
  );
}

function Counter({ to, delay = 0 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 900));
      setV(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay]);
  return v;
}

function ReportView() {
  const byClass = {};
  ROWS.filter((r) => r.status === "ok").forEach((r) => {
    const k = `${r.cells[2]}-${r.cells[3]}`;
    (byClass[k] = byClass[k] || []).push(r.cells[0]);
  });
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
      <div className="relative overflow-hidden rounded-3xl bg-lp-night p-6 text-white">
        <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-[radial-gradient(circle,rgba(31,143,95,0.45),transparent_65%)]" aria-hidden="true" />
        <span className="lp-pop relative grid size-14 place-items-center rounded-2xl bg-lp-green">
          <Check size={28} strokeWidth={3} aria-hidden="true" />
        </span>
        <p className="relative mt-4 font-display text-[2.2rem] leading-none">Onboarding complete.</p>
        <p className="relative mt-2 text-[13px] text-white/55">Simulated run — no data was written anywhere.</p>
        <dl className="relative mt-6 grid grid-cols-2 gap-3">
          {[
            ["students onboarded", C.willImport, "text-[#6fd3a5]"],
            ["rows skipped", C.total - C.willImport, "text-[#e9b860]"],
            ["values normalised", C.healed, "text-[#9db2ff]"],
            ["classroom created", 1, "text-white"],
          ].map(([k, v, tone], i) => (
            <div key={k} className="flex flex-col rounded-2xl bg-white/[0.06] p-4">
              <dt className="text-[12px] text-white/55">{k}</dt>
              <dd className={`order-first font-mono text-3xl font-semibold ${tone}`}><Counter to={v} delay={i * 120} /></dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-wider text-lp-faint">students by classroom</p>
        {Object.entries(byClass).sort().map(([cls, names], i) => (
          <div key={cls} className="lp-pop flex items-center gap-4 rounded-2xl border border-lp-ink/10 bg-lp-card p-4" style={{ animationDelay: `${0.2 + i * 0.12}s` }}>
            <span className={`grid h-12 w-14 shrink-0 place-items-center rounded-xl font-mono text-[15px] font-semibold ${NEW_CLASSES.includes(cls) ? "bg-lp-cobalt text-white" : "bg-lp-ink text-white"}`}>{cls}</span>
            <div className="min-w-0 flex-1">
              <div className="flex -space-x-2">
                {names.map((n) => (
                  <span key={n} title={n} className="grid size-8 place-items-center rounded-full border-2 border-lp-card bg-lp-paper2 text-[10.5px] font-semibold text-lp-ink">
                    {n.split(" ").map((w) => w[0]).join("")}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 truncate text-[12.5px] text-lp-muted">{names.join(", ")}</p>
            </div>
            {NEW_CLASSES.includes(cls) && <span className="rounded-full bg-lp-cobaltSoft px-2 py-0.5 font-mono text-[10.5px] text-lp-cobalt">new</span>}
          </div>
        ))}
        <p className="rounded-2xl bg-lp-paper/70 px-4 py-3 text-[12.5px] text-lp-muted">Skipped and reported: Kabir Mehta (invalid email) · Vihaan Reddy (already enrolled).</p>
      </div>
    </div>
  );
}
