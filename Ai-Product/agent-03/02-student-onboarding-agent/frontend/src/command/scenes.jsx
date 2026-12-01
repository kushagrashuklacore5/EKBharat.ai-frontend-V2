import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle, ArrowRight, CheckCircle2, Download, FileSpreadsheet, Fingerprint, Link2, Loader2, Lock, Play,
  ShieldCheck, Sparkles, Upload, UserCheck, Users, XCircle,
} from "lucide-react";
import { ParticleField } from "./AiCore";

const ease = [0.16, 1, 0.3, 1];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* Light-surface accents per stage (the dark stage uses brighter versions in Constellation). */
export const SCENE_ACCENT = {
  file: ["#3985F6", "#e8f1fe"],
  mapping: ["#6558E8", "#efedfd"],
  validation: ["#19A7A0", "#e3f5f4"],
  duplicates: ["#D8705A", "#fdeee9"],
  classrooms: ["#3985F6", "#e8f1fe"],
  plan: ["#6558E8", "#efedfd"],
  approval: ["#B07610", "#fdf3de"],
  report: ["#19A7A0", "#e3f5f4"],
};

export function SceneFrame({ id, kicker, title, aside, children, className = "" }) {
  const key = String(id || "").replace("stage-", "");
  const [c, soft] = SCENE_ACCENT[key] || SCENE_ACCENT.mapping;
  const n = /Stage (\d)/.exec(kicker || "")?.[1];
  const label = (kicker || "").replace(/^Stage \d · /, "");
  return (
    <motion.section
      id={id}
      className={`cc-card scroll-mt-6 overflow-hidden p-5 sm:p-7 ${className}`}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, ease }}
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px]" style={{ background: `linear-gradient(90deg, ${c}, ${c}00 70%)` }} />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3.5">
          {n && (
            <span className="cc-mono grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[14px] font-semibold" style={{ color: c, background: soft, boxShadow: `inset 0 0 0 1px ${c}33` }}>
              {n.padStart(2, "0")}
            </span>
          )}
          <div>
            {label && <p className="cc-label" style={{ color: c }}>{label}</p>}
            <h2 className="cc-h2 mt-1 !text-[21px] sm:!text-[23px]">{title}</h2>
          </div>
        </div>
        {aside}
      </div>
      {children}
    </motion.section>
  );
}

/* ══════════════ 1 · Upload portal ══════════════ */
export function UploadPortal({ file, fileError, busy, uploadPct, inputRef, onFile, onUpload, onTemplate }) {
  const [over, setOver] = useState(false);
  const reduce = useReducedMotion();
  const uploading = busy === "upload";
  const pct = uploading ? (uploadPct ?? 100) : 0;
  const R = 47, C = 2 * Math.PI * R;

  const onDrop = (e) => {
    e.preventDefault();
    setOver(false);
    if (busy) return;
    const f = e.dataTransfer?.files?.[0];
    if (f) onFile(f);
  };

  return (
    <SceneFrame
      id="stage-file"
      kicker="Stage 1 · File intelligence"
      title="Open the admission portal"
      aside={
        <button type="button" onClick={onTemplate} disabled={!!busy} className="cc-btn cc-btn-ghost">
          <Download size={15} className="text-[var(--cc-gold)]" /> {busy === "template" ? "Preparing…" : "Download template"}
        </button>
      }
    >
      <div className="grid items-center gap-8 lg:grid-cols-[1fr_1fr]">
        <div
          className={`cc-portal ${over ? "over" : ""}`}
          onDragOver={(e) => { e.preventDefault(); if (!busy) setOver(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
          onDrop={onDrop}
          onClick={() => !busy && inputRef.current?.click()}
          onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !busy) { e.preventDefault(); inputRef.current?.click(); } }}
          role="button"
          tabIndex={0}
          aria-label="Upload portal: drop an Excel .xlsx file here, or press Enter to choose one"
          aria-disabled={!!busy}
        >
          <span className="cc-r" /><span className="cc-r a" /><span className="cc-r b" /><span className="cc-r c" />
          <ParticleField stream={uploading || over} color={over ? "#2f8fe0" : "#6558e8"} density={uploading ? 1.2 : 0.5} />
          {uploading && (
            <svg viewBox="0 0 100 100" className="absolute inset-[3%] -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(47,143,224,.15)" strokeWidth="1.2" />
              <circle cx="50" cy="50" r={R} fill="none" stroke="#2f8fe0" strokeWidth="1.8" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} style={{ transition: "stroke-dashoffset .3s" }} />
            </svg>
          )}
          <AnimatePresence mode="wait">
            {file ? (
              <motion.div
                key={file.name + file.size}
                className="cc-sheet-stage relative z-[2]"
                initial={reduce ? false : { y: -170, x: 60, scale: 0.4, rotate: -24, opacity: 0 }}
                animate={uploading && pct >= 100 && !reduce ? { y: [0, -6, 0], scale: [1, 0.92, 1], opacity: 1, rotate: 0, x: 0 } : { y: 0, x: 0, scale: 1, rotate: 0, opacity: 1 }}
                exit={{ scale: 0.2, opacity: 0, filter: "blur(6px)" }}
                transition={uploading && pct >= 100 ? { duration: 1.6, repeat: Infinity } : { type: "spring", stiffness: 120, damping: 16 }}
              >
                <div className="cc-sheet w-[150px] rounded-2xl border border-[rgba(101,88,232,.5)] bg-white p-3 shadow-[0_30px_60px_-20px_rgba(101,88,232,.5)]">
                  <div className="mb-2 flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-[rgba(22,166,161,.15)] text-[var(--cc-green)]"><FileSpreadsheet size={15} /></span>
                    <span className="cc-mono text-[10px] text-[var(--cc-muted)]">.xlsx</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {Array.from({ length: 12 }, (_, i) => (
                      <span key={i} className={`h-2.5 rounded-sm ${i < 3 ? "bg-[rgba(101,88,232,.55)]" : "bg-[rgba(38,51,74,.14)]"}`} style={uploading ? { animation: `cc-blink 1.2s ${i * 0.08}s infinite` } : undefined} />
                    ))}
                  </div>
                  <p className="mt-2 truncate text-[11px] font-semibold text-white" title={file.name}>{file.name}</p>
                  <p className="cc-mono text-[10px] text-[var(--cc-muted)]">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              </motion.div>
            ) : (
              <motion.div key="empty" className="relative z-[2] px-10 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-[rgba(101,88,232,.45)] bg-[rgba(101,88,232,.08)] text-[var(--cc-gold)]" style={{ animation: "cc-float 5s ease-in-out infinite" }}>
                  <Upload size={22} />
                </span>
                <p className="mt-3 text-[15px] font-semibold text-white">{over ? "Release to send it in" : "Drop your admission file"}</p>
                <p className="mt-1 text-[12px] text-[var(--cc-muted)]">or click to browse · .xlsx</p>
              </motion.div>
            )}
          </AnimatePresence>
          <input ref={inputRef} type="file" accept=".xlsx,.xls" hidden onChange={(e) => onFile(e.target.files?.[0] || null)} disabled={!!busy} />
        </div>

        <div>
          <p className="text-[15px] leading-relaxed text-[var(--cc-soft)]">
            Give the agent your school’s admission spreadsheet: one student per row, column headers in the first row. It reads the structure,
            maps every column to a student field, checks each record and prepares a plan. <span className="text-white">Nothing is created until you approve.</span>
          </p>
          <ul className="mt-5 space-y-2.5 text-[13.5px] text-[var(--cc-soft)]">
            {[
              ["Excel .xlsx, first usable worksheet", FileSpreadsheet],
              ["Template headers are recognised automatically", Sparkles],
              ["Cell values stay on the server; the AI sees masked samples only", ShieldCheck],
            ].map(([t, Icon]) => (
              <li key={t} className="flex items-center gap-2.5"><Icon size={15} className="shrink-0 text-[var(--cc-gold)]" />{t}</li>
            ))}
          </ul>
          {fileError && <p role="alert" className="mt-4 rounded-xl border border-[rgba(217,61,66,.35)] bg-[rgba(217,61,66,.08)] px-3.5 py-2.5 text-[13px] text-[var(--cc-red)]">{fileError}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3" aria-live="polite">
            <button type="button" onClick={onUpload} disabled={!file || !!busy} className="cc-btn cc-btn-warm h-12 pl-6 pr-5 text-[14.5px]">
              {uploading ? <Loader2 size={16} className="cc-spin" /> : <Sparkles size={16} />}
              {uploading ? (uploadPct !== null && uploadPct < 100 ? `Uploading ${uploadPct}%` : "Agent is reading the file…") : "Send to the agent"}
            </button>
            {file && !uploading && <span className="text-[12.5px] text-[var(--cc-muted)]">Ready: <span className="text-white">{file.name}</span></span>}
          </div>
        </div>
      </div>
    </SceneFrame>
  );
}

/* ══════════════ 1b · The file, understood (real headers, no values) ══════════════ */
export function FileScene({ review, facts }) {
  const cols = facts.columns;
  const show = cols.slice(0, 8);
  const rows = Math.min(review.file?.rowCount ?? 0, 7);
  const tone = (c) => (c.status === "mapped" ? "lit" : c.status === "unmapped" && c.decidedBy === "human" ? "off" : "warn");
  return (
    <SceneFrame
      id="stage-file"
      kicker="Stage 1 · File intelligence"
      title={review.file?.name || "Your spreadsheet"}
      aside={<span className="cc-chip gold">{review.file?.sheetName ? `Sheet “${review.file.sheetName}” · ` : ""}{plural(review.file?.rowCount ?? 0, "row")} · {plural(review.file?.columnCount ?? cols.length, "column")}</span>}
    >
      <div className="cc-sheet-stage overflow-hidden py-4">
        <div className="cc-sheet mx-auto w-full max-w-[860px] rounded-2xl border border-[var(--cc-line2)] bg-white p-4 shadow-[0_40px_80px_-40px_rgba(47,143,224,.45)]">
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${show.length + (cols.length > 8 ? 1 : 0)}, minmax(0,1fr))` }}>
            {show.map((c, i) => (
              <motion.div key={c.sourceColumn} className={`cc-hcell ${tone(c)}`} title={c.sourceColumn} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.12, duration: 0.5, ease }}>
                {c.sourceColumn}
              </motion.div>
            ))}
            {cols.length > 8 && <div className="cc-hcell justify-center">+{cols.length - 8}</div>}
            {Array.from({ length: rows }, (_, r) =>
              Array.from({ length: show.length + (cols.length > 8 ? 1 : 0) }, (_, c) => (
                <motion.div key={`${r}-${c}`} className="cc-cell" initial={{ opacity: 0.2 }} animate={{ opacity: [0.2, 1, 0.55] }} transition={{ delay: 0.6 + r * 0.12 + c * 0.04, duration: 1.2 }} style={{ background: (r + c) % 5 === 0 ? "rgba(47,143,224,.08)" : undefined }} />
              ))
            )}
          </div>
          {(review.file?.rowCount ?? 0) > rows && <p className="cc-mono mt-3 text-center text-[11px] text-[var(--cc-muted)]">… {review.file.rowCount - rows} more rows</p>}
        </div>
      </div>
      <p className="mt-2 flex items-center gap-2 text-[12.5px] text-[var(--cc-muted)]"><ShieldCheck size={14} className="text-[var(--cc-gold)]" /> Real column headers from your file. Cell values never leave the server, so rows are shown as shapes.</p>
    </SceneFrame>
  );
}

/* ══════════════ 2 · Mapping ══════════════ */
const FIELD_NAME = { fullName: "fullName", email: "email", className: "className", section: "section", parentName: "parentName", phone: "phone", dob: "dob", admissionDate: "admissionDate", bloodGroup: "bloodGroup", address: "address" };

export function MappingScene({ review, facts, fieldLabel, codeText, onEdit }) {
  const [hover, setHover] = useState(null);
  const cols = facts.columns;
  const reasons = review.aiReview?.reasons || {};
  const samples = review.aiReview?.samples || {};
  const kindOf = (c) => (c.status === "mapped" ? "mapped" : c.status === "unmapped" && c.decidedBy === "human" ? "ignored" : "needs");
  const targets = useMemo(() => {
    const t = [];
    for (const c of cols) if (c.status === "mapped" && !t.includes(c.targetField)) t.push(c.targetField);
    if (cols.some((c) => kindOf(c) === "needs")) t.push("__needs");
    if (cols.some((c) => kindOf(c) === "ignored")) t.push("__ignored");
    return t;
  }, [cols]); // eslint-disable-line react-hooks/exhaustive-deps
  const H = 46;
  const rowsN = Math.max(cols.length, targets.length);
  const y = (i, n) => (i + 0.5) * H + ((rowsN - n) * H) / 2;
  const color = (c) => {
    const k = kindOf(c);
    if (k === "needs") return "#e6a52c";
    if (k === "ignored") return "rgba(38,51,74,.35)";
    if (c.decidedBy === "llm") return "#6558e8";
    if (c.decidedBy === "rule") return "#16a6a1";
    return "#2f8fe0";
  };
  const targetIndex = (c) => {
    const k = kindOf(c);
    return targets.indexOf(k === "mapped" ? c.targetField : k === "needs" ? "__needs" : "__ignored");
  };
  const info = hover != null ? cols[hover] : null;
  const label = (t) => (t === "__needs" ? "Needs your decision" : t === "__ignored" ? "Not imported" : FIELD_NAME[t] || fieldLabel(t));

  return (
    <SceneFrame
      id="stage-mapping"
      kicker="Stage 2 · Intelligent column mapping"
      title="Every header, understood"
      aside={
        <div className="flex flex-wrap gap-2">
          <span className="cc-chip good">{facts.mapped.length} mapped</span>
          {facts.needs.length > 0 && <span className="cc-chip warn">{facts.needs.length} need you</span>}
          {facts.ignored.length > 0 && <span className="cc-chip">{facts.ignored.length} left out</span>}
        </div>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="overflow-x-auto">
          <div className="relative min-w-[560px]" style={{ height: rowsN * H }}>
            <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 100 ${rowsN * H}`} preserveAspectRatio="none" aria-hidden="true">
              {cols.map((c, i) => {
                const ti = targetIndex(c);
                const y1 = y(i, cols.length), y2 = y(ti, targets.length);
                const d = `M 36 ${y1} C 50 ${y1}, 50 ${y2}, 64 ${y2}`;
                const dim = hover != null && hover !== i;
                const k = kindOf(c);
                return (
                  <g key={c.sourceColumn} opacity={dim ? 0.12 : 1} style={{ transition: "opacity .3s" }}>
                    <path d={d} fill="none" stroke={color(c)} strokeWidth={hover === i ? 2.6 : 1.6} vectorEffect="non-scaling-stroke" pathLength="1"
                      strokeDasharray={k === "mapped" ? 1 : "0.02 0.02"} style={k === "mapped" ? { animation: `cc-draw 1.1s ${0.1 + i * 0.07}s var(--cc-ease) both` } : undefined} />
                    {k === "mapped" && (
                      <path d={d} fill="none" stroke={color(c)} strokeWidth="3.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength="1" strokeDasharray="0.001 0.12" style={{ animation: `cc-dash ${2 + (i % 3) * 0.4}s linear infinite`, opacity: 0.9 }} />
                    )}
                  </g>
                );
              })}
            </svg>
            {cols.map((c, i) => {
              const k = kindOf(c);
              return (
                <motion.button
                  key={c.sourceColumn}
                  type="button"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onClick={onEdit}
                  className={`absolute left-0 flex h-[34px] w-[36%] items-center justify-between gap-2 rounded-xl border px-3 text-left text-[12.5px] transition-colors ${hover === i ? "border-[rgba(101,88,232,.7)] bg-[rgba(101,88,232,.12)] text-white" : "border-[var(--cc-line2)] bg-white text-[var(--cc-soft)]"}`}
                  style={{ top: y(i, cols.length) - 17 }}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.5, ease }}
                  aria-label={`${c.sourceColumn}: ${k === "mapped" ? `mapped to ${fieldLabel(c.targetField)}` : k === "ignored" ? "not imported" : "needs your decision"}`}
                >
                  <span className="truncate">{c.sourceColumn}</span>
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color(c), boxShadow: `0 0 10px ${color(c)}` }} />
                </motion.button>
              );
            })}
            {targets.map((t, i) => (
              <motion.div
                key={t}
                className={`cc-mono absolute right-0 flex h-[34px] w-[36%] items-center rounded-xl border px-3 text-[12px] font-semibold ${t === "__needs" ? "border-dashed border-[rgba(230,165,44,.55)] text-[var(--cc-amber)]" : t === "__ignored" ? "border-dashed border-[var(--cc-line2)] text-[var(--cc-muted)]" : "border-[rgba(47,143,224,.3)] bg-[rgba(47,143,224,.06)] text-[var(--cc-cyan)]"} ${info && targetIndex(info) === i ? "ring-2 ring-[var(--cc-gold)]" : ""}`}
                style={{ top: y(i, targets.length) - 17 }}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.05, duration: 0.5, ease }}
              >
                <span className="truncate">{label(t)}</span>
              </motion.div>
            ))}
          </div>
        </div>
        <aside className="rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-sunken)] p-4">
          <p className="cc-label">Why this mapping</p>
          <AnimatePresence mode="wait">
            {info ? (
              <motion.div key={info.sourceColumn} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 space-y-2 text-[13px]">
                <p className="text-white"><span className="cc-mono">{info.sourceColumn}</span> <ArrowRight size={12} className="inline text-[var(--cc-muted)]" /> <span className="cc-mono text-[var(--cc-cyan)]">{info.status === "mapped" ? info.targetField : "—"}</span></p>
                <p className="text-[var(--cc-soft)]">
                  {info.status === "mapped"
                    ? info.decidedBy === "llm" ? `AI mapping, checked by the mapping guard${typeof info.confidence === "number" ? ` · ${Math.round(info.confidence * 100)}% sure` : ""}` : info.decidedBy === "rule" ? "Exact header match (no AI needed)" : "Chosen by an administrator"
                    : info.status === "unmapped" && info.decidedBy === "human" ? "Left out by an administrator" : (info.errors || []).map(codeText).join(" · ") || "Waiting for your decision"}
                </p>
                {reasons[info.sourceColumn] && <p className="italic text-[var(--cc-muted)]">“{reasons[info.sourceColumn]}”</p>}
                {(samples[info.sourceColumn] || []).length > 0 && <p className="cc-mono text-[11.5px] text-[var(--cc-muted)]">masked samples: {samples[info.sourceColumn].join(", ")}</p>}
              </motion.div>
            ) : (
              <motion.p key="none" className="mt-3 text-[13px] text-[var(--cc-muted)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>Hover or focus a column to see how the agent decided.</motion.p>
            )}
          </AnimatePresence>
          <div className="mt-4 space-y-1.5 border-t border-[var(--cc-line)] pt-3 text-[11.5px] text-[var(--cc-muted)]">
            {[["#6558e8", "AI mapping"], ["#16a6a1", "Header match"], ["#2f8fe0", "Your choice"], ["#e6a52c", "Needs decision"]].map(([c, t]) => (
              <p key={t} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: c }} />{t}</p>
            ))}
          </div>
          <button type="button" onClick={onEdit} className="cc-btn cc-btn-ghost mt-4 h-9 w-full text-[12.5px]">Edit mappings <ArrowRight size={14} /></button>
        </aside>
      </div>
    </SceneFrame>
  );
}

/* ══════════════ 3 · Validation ══════════════ */
export function ValidationScene({ review, facts, codeText }) {
  const [sel, setSel] = useState(null);
  const total = facts.total;
  const cap = Math.min(total, 480);
  const header = review.file?.headerRowNumber ?? 1;
  const byRow = useMemo(() => {
    const m = new Map();
    for (const i of facts.issues) if (i.rowNumber != null) { if (!m.has(i.rowNumber)) m.set(i.rowNumber, []); m.get(i.rowNumber).push(i); }
    return m;
  }, [facts.issues]);
  const bad = new Set(facts.invalidRows), dup = new Set(facts.dupRows), heal = new Set(facts.healedRows);
  const cellOf = useMemo(() => {
    const m = new Map();
    for (const r of byRow.keys()) m.set(Math.max(0, Math.min(cap - 1, r - header - 1)), r);
    return m;
  }, [byRow, cap, header]);
  const cls = (i) => {
    const r = cellOf.get(i);
    if (!facts.validated) return "pend";
    if (r == null) return "";
    if (bad.has(r)) return "bad";
    if (dup.has(r)) return "dup";
    if (heal.has(r)) return "heal";
    return "";
  };
  const selIssues = sel != null ? byRow.get(sel) || [] : [];
  const counter = (label, v, c) => (
    <div className="rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-sunken)] px-4 py-3">
      <p className="cc-mono text-[26px] font-semibold leading-none" style={{ color: c }}>{v ?? "—"}</p>
      <p className="mt-1.5 text-[12px] text-[var(--cc-muted)]">{label}</p>
    </div>
  );
  return (
    <SceneFrame
      id="stage-validation"
      kicker="Stage 3 · Data validation"
      title={facts.validated ? (facts.invalid ? "Some records need attention" : "Every record checks out") : "Validation is waiting for the mapping"}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        {counter("valid rows", facts.valid, "var(--cc-green)")}
        {counter("rows to fix", facts.invalid, facts.invalid ? "var(--cc-red)" : "var(--cc-soft)")}
        {counter("repeated emails", facts.validated ? facts.dupRows.length : null, facts.dupRows.length ? "var(--cc-amber)" : "var(--cc-soft)")}
        {counter("values converted", facts.validated ? facts.healCount : null, "var(--cc-cyan)")}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <div className="cc-rows" role="list" aria-label={`${total} rows`}>
            {Array.from({ length: cap }, (_, i) => {
              const r = cellOf.get(i);
              const c = cls(i);
              return (
                <button
                  key={i}
                  type="button"
                  role="listitem"
                  className={`cc-row ${c} ${sel != null && r === sel ? "sel" : ""}`}
                  style={{ animation: facts.validated ? `cc-pop .4s ${Math.min(i, 120) * 0.01}s backwards` : undefined }}
                  onClick={() => r != null && setSel(r)}
                  onMouseEnter={() => r != null && setSel(r)}
                  aria-label={r != null ? `Excel row ${r}: ${(byRow.get(r) || []).map((x) => codeText(x.code)).join(", ")}` : `Row ${i + header + 1}`}
                  tabIndex={r != null ? 0 : -1}
                />
              );
            })}
          </div>
          {total > cap && <p className="cc-mono mt-2 text-[11px] text-[var(--cc-muted)]">Showing the first {cap} of {total} rows.</p>}
          <div className="mt-3 flex flex-wrap gap-3 text-[11.5px] text-[var(--cc-muted)]">
            <span className="flex items-center gap-1.5"><i className="cc-row inline-block h-3 w-3" />valid</span>
            <span className="flex items-center gap-1.5"><i className="cc-row bad inline-block h-3 w-3" />must be fixed</span>
            <span className="flex items-center gap-1.5"><i className="cc-row dup inline-block h-3 w-3" />repeated email</span>
            <span className="flex items-center gap-1.5"><i className="cc-row heal inline-block h-3 w-3" />converted with a note</span>
          </div>
        </div>
        <aside className="rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-sunken)] p-4">
          <p className="cc-label">Row inspector</p>
          {sel != null ? (
            <div className="mt-3">
              <p className="text-[14px] font-semibold text-white">Excel row {sel}</p>
              <ul className="mt-2 space-y-1.5">
                {selIssues.map((x, k) => (
                  <li key={k} className={`rounded-lg px-2.5 py-1.5 text-[12px] ${x.blocking ? "bg-[rgba(217,61,66,.1)] text-[var(--cc-red)]" : "bg-[rgba(47,143,224,.07)] text-[var(--cc-cyan)]"}`}>
                    {codeText(x.code)}{x.sourceColumn ? ` · “${x.sourceColumn}”` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-3 text-[13px] text-[var(--cc-muted)]">{facts.validated ? "Highlighted squares are rows the agent flagged. Point at one to see why." : "The agent validates rows once every column has a decision."}</p>
          )}
        </aside>
      </div>
    </SceneFrame>
  );
}

/* ══════════════ 4 · Duplicates ══════════════ */
export function DuplicateScene({ facts }) {
  const groups = useMemo(() => {
    const parent = new Map();
    const find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
    const add = (x) => { if (!parent.has(x)) parent.set(x, x); };
    for (const i of facts.issues) {
      if (i.category !== "duplicate" || i.rowNumber == null) continue;
      add(i.rowNumber);
      for (const r of i.details?.relatedRows || []) { add(r); parent.set(find(r), find(i.rowNumber)); }
    }
    const g = new Map();
    for (const x of parent.keys()) { const root = find(x); if (!g.has(root)) g.set(root, []); g.get(root).push(x); }
    return [...g.values()].map((rows) => rows.sort((a, b) => a - b));
  }, [facts.issues]);

  return (
    <SceneFrame id="stage-duplicates" kicker="Stage 4 · Duplicate detection" title={groups.length ? "Records that point to one student" : "No student appears twice"}>
      {!facts.validated ? (
        <p className="text-[13.5px] text-[var(--cc-muted)]">Duplicate detection runs with validation, once the mapping is complete.</p>
      ) : groups.length === 0 ? (
        <div className="flex items-center gap-4 rounded-2xl border border-[rgba(22,166,161,.3)] bg-[rgba(22,166,161,.06)] p-5">
          <CheckCircle2 className="shrink-0 text-[var(--cc-green)]" size={26} />
          <p className="text-[13.5px] text-[var(--cc-soft)]">No email address repeats inside this file. When the import runs, the agent also checks existing accounts: a student who already exists is reported as <span className="text-white">“already existed”</span> and never created twice.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((rows, gi) => {
            const n = rows.length;
            return (
              <motion.div key={rows.join("-")} className="relative h-[200px] rounded-2xl border border-[rgba(230,165,44,.3)] bg-[rgba(230,165,44,.04)]" initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: gi * 0.1, duration: 0.6, ease }}>
                <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden="true">
                  {rows.map((r, k) => {
                    const a = -Math.PI / 2 + (k / n) * Math.PI * 2;
                    const x = 100 + Math.cos(a) * 62, yy = 100 + Math.sin(a) * 62;
                    return <line key={r} x1="100" y1="100" x2={x} y2={yy} stroke="#e6a52c" strokeOpacity=".6" strokeWidth="1.4" strokeDasharray="3 5" style={{ animation: "cc-dash 1.6s linear infinite" }} />;
                  })}
                  <circle cx="100" cy="100" r="22" fill="rgba(230,165,44,.12)" stroke="#e6a52c" strokeWidth="1.4" />
                </svg>
                <span className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center text-[var(--cc-amber)]"><Link2 size={18} /></span>
                {rows.map((r, k) => {
                  const a = -Math.PI / 2 + (k / n) * Math.PI * 2;
                  return (
                    <span key={r} className="cc-mono absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-[rgba(230,165,44,.7)] bg-white text-[11px] font-semibold text-white" style={{ left: `${50 + Math.cos(a) * 31}%`, top: `${50 + Math.sin(a) * 31}%` }} title={`Excel row ${r}`}>
                      {r}
                    </span>
                  );
                })}
                <p className="absolute bottom-2 left-0 right-0 text-center text-[11.5px] text-[var(--cc-amber)]">Same email · rows {rows.join(", ")}</p>
              </motion.div>
            );
          })}
          <p className="text-[13px] text-[var(--cc-soft)] md:col-span-2 xl:col-span-3">These rows share one email address, so they would create the same account. Keep one row per student in the file and upload it again. Existing accounts are also checked when the import runs.</p>
        </div>
      )}
    </SceneFrame>
  );
}

/* ══════════════ 5 · Classrooms ══════════════ */
export function ClassroomScene({ facts, before, after }) {
  const tiles = useMemo(() => {
    const names = new Set([...(before ? Object.keys(before) : []), ...(after ? Object.keys(after) : [])]);
    return [...names].sort().map((name) => ({ name, was: before?.[name] || 0, now: after ? after[name] || 0 : null }));
  }, [before, after]);
  return (
    <SceneFrame
      id="stage-classrooms"
      kicker="Stage 5 · Classroom preparation"
      title={after ? "Students have taken their seats" : "Where each student will go"}
      aside={
        <div className="flex flex-wrap gap-2">
          <span className={`cc-chip ${facts.hasClass ? "good" : ""}`}>{facts.hasClass ? "✓" : "○"} class column</span>
          <span className={`cc-chip ${facts.hasSection ? "good" : ""}`}>{facts.hasSection ? "✓" : "○"} section column</span>
        </div>
      }
    >
      {!facts.hasClass && !facts.hasSection ? (
        <p className="text-[13.5px] text-[var(--cc-muted)]">This file has no class or section column, so students will be created without a classroom.</p>
      ) : (
        <p className="mb-5 text-[13.5px] text-[var(--cc-soft)]">
          {after
            ? "Live classroom counts after the import. New arrivals are highlighted."
            : "Each student is placed in the classroom named by their class and section. Existing classrooms in your school are shown below; a row whose classroom is missing or ambiguous is reported, never guessed."}
        </p>
      )}
      {tiles.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {tiles.map((t, i) => {
            const delta = t.now != null ? t.now - t.was : 0;
            return (
              <motion.div key={t.name} className={`relative rounded-2xl border p-4 ${delta > 0 ? "border-[rgba(47,143,224,.55)] bg-[rgba(47,143,224,.06)]" : "border-[var(--cc-line)] bg-[var(--cc-sunken)]"}`} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04, duration: 0.5, ease }}>
                <p className="truncate text-[13px] font-semibold text-white" title={t.name}>{t.name}</p>
                <p className="cc-mono mt-1 text-[22px] font-semibold text-[var(--cc-soft)]">{t.now ?? t.was}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {Array.from({ length: Math.min(t.now ?? t.was, 18) }, (_, k) => {
                    const isNew = t.now != null && k >= t.was;
                    return <motion.i key={k} className={`h-2 w-2 rounded-full ${isNew ? "bg-[var(--cc-cyan)] shadow-[0_0_8px_var(--cc-cyan)]" : "bg-[rgba(38,51,74,.35)]"}`} initial={isNew ? { y: -40, opacity: 0, scale: 0.3 } : false} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: 0.4 + k * 0.08, type: "spring", stiffness: 200, damping: 14 }} />;
                  })}
                </div>
                {delta > 0 && <span className="cc-mono absolute right-3 top-3 rounded-full bg-[var(--cc-cyan)] px-2 py-0.5 text-[10.5px] font-bold text-[#fff]">+{delta}</span>}
              </motion.div>
            );
          })}
        </div>
      ) : (
        <p className="text-[13px] text-[var(--cc-muted)]">No classrooms have students yet.</p>
      )}
      {facts.totals && (facts.totals.classroomNotFound > 0 || facts.totals.classroomAmbiguous > 0) && (
        <p className="mt-4 flex items-center gap-2 text-[13px] text-[var(--cc-amber)]"><AlertTriangle size={15} /> {facts.totals.classroomNotFound || 0} row(s) named a classroom that doesn’t exist and {facts.totals.classroomAmbiguous || 0} matched more than one. Those students were created without a classroom.</p>
      )}
    </SceneFrame>
  );
}

/* ══════════════ 6 · Plan + 7 · Approval ══════════════ */
export function PlanAndApproval({ review, facts, busy, canApprove, hasUnsaved, result, onApprove, onReject, onExecute, onShowIssues }) {
  const checks = [
    ["Every column has a decision", facts.needs.length === 0],
    ["Required fields are covered", facts.missing.length === 0],
    ["All rows passed validation", facts.validated && !facts.invalid],
    ["No repeated emails in the file", facts.validated && facts.dupRows.length === 0],
  ];
  const rowsToImport = review.approval?.rowCount ?? facts.total;
  const fp = String(review.jobId || "").replace(/[^a-z0-9]/gi, "").slice(-12).toUpperCase();
  const stat = (label, v, c) => (
    <div className="rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-sunken)] px-4 py-3.5">
      <p className="cc-mono text-[28px] font-semibold leading-none" style={{ color: c }}>{v}</p>
      <p className="mt-1.5 text-[12px] text-[var(--cc-muted)]">{label}</p>
    </div>
  );

  return (
    <div id="stage-plan" className="scroll-mt-6 grid gap-5 xl:grid-cols-[1fr_1.05fr]">
      <motion.section className="cc-doc p-6" initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, ease }}>
        <span className="beam" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="cc-label !text-[var(--cc-indigo)]">Stage 6 · Secure execution plan</p>
            <h2 className="cc-h2 mt-1 !text-[23px]">Import plan</h2>
            <p className="cc-mono mt-2 text-[11px] text-[var(--cc-muted)]">job …{fp} · version {review.version}</p>
          </div>
          <span className="cc-seal">{facts.approved ? <Lock size={24} /> : <Fingerprint size={26} />}</span>
        </div>
        <dl className="mt-5 grid gap-x-6 gap-y-2.5 text-[13px] sm:grid-cols-2">
          {[
            ["File", review.file?.name],
            ["Worksheet", review.file?.sheetName || "—"],
            ["Rows in plan", rowsToImport],
            ["Columns imported", `${facts.mapped.length} of ${facts.columns.length}`],
            ["Custom fields", facts.customFields.length ? facts.customFields.map((f) => f.label).join(", ") : "None"],
            ["Classrooms", facts.hasClass && facts.hasSection ? "Placed by class & section" : "Not placed"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-dashed border-[var(--cc-line)] pb-2">
              <dt className="text-[var(--cc-muted)]">{k}</dt>
              <dd className="truncate text-right font-medium text-white" title={String(v)}>{v}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-5 space-y-2">
          {checks.map(([t, ok], i) => (
            <motion.li key={t} className="flex items-center gap-2.5 text-[13px]" initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.3 + i * 0.18 }}>
              {ok ? <CheckCircle2 size={16} className="text-[var(--cc-green)]" /> : <XCircle size={16} className="text-[var(--cc-amber)]" />}
              <span className={ok ? "text-[var(--cc-soft)]" : "text-[var(--cc-amber)]"}>{t}</span>
            </motion.li>
          ))}
        </ul>
        <p className="mt-5 text-[12px] text-[var(--cc-muted)]">Approving freezes this exact mapping and row count on the server. Any later change needs a new upload.</p>
      </motion.section>

      <section id="stage-approval" className="scroll-mt-6">
        {facts.approved ? (
          <div className="cc-card h-full p-6">
            <p className="cc-label !text-[var(--cc-teal-ink)]">Stage 7 · Human approval · recorded</p>
            <h2 className="cc-h2 mt-1 !text-[23px]">Approved{review.approval?.approvedAt ? ` · ${new Date(review.approval.approvedAt).toLocaleString()}` : ""}</h2>
            <p className="mt-3 text-[13.5px] text-[var(--cc-soft)]">The plan is locked. Running it creates {plural(rowsToImport, "student account")}; rows that already exist are never duplicated, so running again is safe.</p>
            <div id="stage-execution" className="mt-6 flex flex-wrap items-center gap-3">
              <button type="button" onClick={onExecute} disabled={!!busy} className="cc-btn cc-btn-green h-12 px-6 text-[14.5px]">
                {busy === "execute" ? <Loader2 size={17} className="cc-spin" /> : <Play size={17} />}
                {busy === "execute" ? "Creating accounts…" : result ? "Run again" : "Execute import"}
              </button>
              <span className="text-[12.5px] text-[var(--cc-muted)]">Stage 8 · Secure execution</span>
            </div>
          </div>
        ) : (
          <div className={facts.ready ? "cc-gate h-full" : "h-full"}>
            <div className={facts.ready ? "inner h-full" : "cc-card h-full p-6"}>
              <p className={`cc-label ${facts.ready ? "!text-[var(--cc-gold)]" : ""}`}>Stage 7 · Human approval</p>
              <h2 className="cc-h2 mt-1 !text-[23px]">{facts.ready ? "Your decision" : "Not ready for approval"}</h2>
              <p className="mt-2 text-[13.5px] text-[var(--cc-soft)]">
                {facts.ready
                  ? hasUnsaved ? "Save or discard your mapping changes first." : "The agent has paused. Nothing has been written. Review the plan, then decide."
                  : `${plural(facts.blocking, "blocking issue")} must be resolved first.`}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {stat("to import", rowsToImport, "var(--cc-navy)")}
                {stat("valid", facts.valid ?? "—", "var(--cc-green)")}
                {stat("invalid", facts.invalid ?? "—", facts.invalid ? "var(--cc-red)" : "var(--cc-soft)")}
                {stat("duplicates", facts.validated ? facts.dupRows.length : "—", facts.dupRows.length ? "var(--cc-amber)" : "var(--cc-soft)")}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                {facts.ready ? (
                  <>
                    <button type="button" onClick={onApprove} disabled={!canApprove || !!busy} className="cc-btn cc-btn-amber h-12 px-6 text-[14.5px]">
                      {busy === "approve" ? <Loader2 size={17} className="cc-spin" /> : <UserCheck size={17} />} {busy === "approve" ? "Recording approval…" : "Approve plan"}
                    </button>
                    <button type="button" onClick={onReject} disabled={!!busy} className="cc-btn cc-btn-danger h-12 px-5">
                      <XCircle size={16} /> Reject & discard
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={onShowIssues} className="cc-btn cc-btn-ghost h-11">
                    <AlertTriangle size={15} className="text-[var(--cc-amber)]" /> Show what blocks approval
                  </button>
                )}
              </div>
              {facts.ready && <p className="mt-4 text-[12px] text-[var(--cc-muted)]">Reject discards this import in your browser; nothing was written to the database.</p>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/* ══════════════ 9 · Report ══════════════ */
function CountUp({ to }) {
  const [v, setV] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) { setV(to); return undefined; }
    let raf; const t0 = performance.now();
    const step = (now) => { const t = Math.min(1, (now - t0) / 1100); setV(Math.round(to * (1 - Math.pow(1 - t, 3)))); if (t < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, reduce]);
  return <>{v}</>;
}

function Burst() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return undefined;
    const c = ref.current; if (!c) return undefined;
    const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = r.width * dpr; c.height = r.height * dpr;
    const x = c.getContext("2d"); x.scale(dpr, dpr);
    const cols = ["#6558e8", "#16a6a1", "#2f8fe0", "#8b6cf0", "#ffffff"];
    const P = Array.from({ length: 140 }, () => {
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 7;
      return { x: r.width / 2, y: r.height * 0.42, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, l: 1, s: 1 + Math.random() * 2.4, c: cols[(Math.random() * cols.length) | 0] };
    });
    let raf; const t0 = performance.now();
    const f = (now) => {
      const t = now - t0;
      x.clearRect(0, 0, r.width, r.height);
      for (const p of P) { p.vy += 0.09; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; x.globalAlpha = Math.max(0, 1 - t / 2600); x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.s, 0, 7); x.fill(); }
      if (t < 2600) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}

export function CompletionReport({ result }) {
  const t = result.totals || {};
  const ok = result.status === "completed" && !t.failed;
  // Rows refused because the account already exists (not created by this import): reported, never duplicated.
  const existing = (result.rows || []).filter((r) => r.student?.status === "failed" && r.student?.error?.code === "STUDENT_ALREADY_EXISTS").length;
  const items = [
    ["students created", t.created ?? 0, "var(--cc-green)"],
    ["already existed", t.alreadyCreated ?? 0, "var(--cc-cyan)"],
    ["placed in a classroom", t.assigned ?? 0, "var(--cc-gold)"],
    ["could not be created", t.failed ?? 0, t.failed ? "var(--cc-red)" : "var(--cc-soft)"],
  ];
  return (
    <motion.section id="stage-report" className="cc-card relative scroll-mt-6 overflow-hidden p-6 sm:p-8" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease }}>
      {ok && <Burst key={result.jobId} />}
      <div className="relative flex flex-wrap items-center gap-5">
        <motion.span className={`grid h-16 w-16 place-items-center rounded-2xl ${ok ? "bg-[rgba(22,166,161,.15)] text-[var(--cc-green)]" : "bg-[rgba(230,165,44,.15)] text-[var(--cc-amber)]"}`} initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 180, damping: 12, delay: 0.2 }}>
          {ok ? <ShieldCheck size={30} /> : <AlertTriangle size={28} />}
        </motion.span>
        <div>
          <p className="cc-label">Stage 9 · Onboarding report</p>
          <h2 className="cc-display text-[2.3rem] leading-none text-[var(--cc-navy)]">{ok ? "Onboarding complete." : "Finished, with some rows to review."}</h2>
          {result.repeated && <p className="mt-1 text-[13px] text-[var(--cc-cyan)]">This import had already run. These are its results; nothing was created again.</p>}
          {existing > 0 && <p className="mt-1 text-[13px] text-[var(--cc-cyan)]">{plural(existing, "row")} matched a student who already has an account, so no second account was created.</p>}
        </div>
      </div>
      <div className="relative mt-7 grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map(([label, v, c]) => (
          <div key={label} className="rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-sunken)] p-4">
            <p className="cc-mono text-[34px] font-semibold leading-none" style={{ color: c }}><CountUp to={v} /></p>
            <p className="mt-2 text-[12.5px] text-[var(--cc-muted)]">{label}</p>
          </div>
        ))}
      </div>
      <p className="relative mt-5 flex items-center gap-2 text-[12.5px] text-[var(--cc-muted)]"><Users size={14} className="text-[var(--cc-gold)]" /> The full per-row report, password tools and credential export are below.</p>
    </motion.section>
  );
}
