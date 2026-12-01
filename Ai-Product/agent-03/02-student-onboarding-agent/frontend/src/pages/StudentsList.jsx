import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, LayoutGrid, List, Mail, School, ScanLine, Search, UserRound, X } from "lucide-react";
import { useAuth } from "../auth/auth";
import AdminLayout from "../components/AdminLayout";

/*
 * The school's students (GET /api/directory/students, admin only), with search, class and
 * section filters, and a profile panel that reads the student's custom fields
 * (GET /api/onboarding/students/lms-student:<id>/custom-fields). Read-only, as before.
 */
const ease = [0.16, 1, 0.3, 1];
const initials = (n) => (n || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const TONES = [["#6558e8", "#efedfd"], ["#16a6a1", "#e2f5f4"], ["#2f8fe0", "#e6f1fc"], ["#8b6cf0", "#f2edfe"], ["#d99a1e", "#fdf3de"], ["#26334a", "#e9ecf3"]];
const tone = (g) => (g ? TONES[[...String(g)].reduce((n, ch) => n + ch.charCodeAt(0), 0) % TONES.length] : ["#7b8499", "#f1f3f8"]);
/** "Grade 7 - A" -> { grade: "7", section: "A" }; other names keep the whole name as the class. */
function splitClass(name) {
  if (!name) return { grade: null, section: null };
  const m = /^(?:grade|class|std)?\s*([^-–]+?)\s*[-–]\s*(.+)$/i.exec(name.trim());
  return m ? { grade: m[1].trim(), section: m[2].trim() } : { grade: name.trim(), section: null };
}

export default function StudentsList() {
  const { token, API } = useAuth();
  const auth = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState("");
  const [section, setSection] = useState("");
  const [view, setView] = useState(() => (typeof window !== "undefined" && window.innerWidth < 640 ? "cards" : "table"));
  const [open, setOpen] = useState(null);

  useEffect(() => {
    axios.get(`${API}/directory/students`, { headers: auth })
      .then((r) => setRows(r.data.students))
      .catch((e) => setError(e.response?.data?.error?.message || "Could not load students."));
  }, [API, auth]);

  const enriched = useMemo(() => (rows || []).map((s) => ({ ...s, ...splitClass(s.classroom) })), [rows]);
  const grades = useMemo(() => [...new Set(enriched.map((s) => s.grade).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [enriched]);
  const sections = useMemo(() => [...new Set(enriched.filter((s) => !grade || s.grade === grade).map((s) => s.section).filter(Boolean))].sort(), [enriched, grade]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return enriched.filter((s) =>
      (!needle || `${s.name} ${s.email} ${s.id} ${s.classroom || ""}`.toLowerCase().includes(needle))
      && (!grade || (grade === "__none" ? !s.classroom : s.grade === grade))
      && (!section || s.section === section));
  }, [enriched, q, grade, section]);

  const placed = (rows || []).filter((s) => s.classroom).length;
  const filtered = !!(q || grade || section);
  const clear = () => { setQ(""); setGrade(""); setSection(""); };

  return (
    <AdminLayout>
      <div className="mx-auto max-w-[1320px] space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--cc-muted)]">
              <span>Workspace</span><span aria-hidden="true">/</span><span className="text-[var(--cc-text)]">Students</span>
            </p>
            <h1 className="cc-display mt-2 text-[2.4rem] leading-[1.05] text-[var(--cc-navy)] sm:text-[2.75rem]">Students</h1>
            <p className="mt-1.5 text-[14px] text-[var(--cc-soft)]">Everyone enrolled in your school, with their classroom and details.</p>
          </div>
          <Link to="/admin/student-import" className="cc-btn cc-btn-primary"><ScanLine size={16} /> Import students</Link>
        </header>

        {/* summary strip: real counts from the directory */}
        <div className="grid grid-cols-3 gap-3 sm:max-w-xl">
          {[
            ["Total", rows ? `${rows.length}${rows.length >= 500 ? "+" : ""}` : null, "#26334a"],
            ["In a classroom", rows ? placed : null, "#16a6a1"],
            ["No classroom", rows ? rows.length - placed : null, "#d99a1e"],
          ].map(([l, v, c]) => (
            <div key={l} className="cc-card px-4 py-3">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--cc-muted)]"><span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />{l}</p>
              {v === null ? <div className="cc-skel mt-2 h-6 w-12" /> : <p className="cc-kpi mt-1.5 text-[24px] text-[var(--cc-text)]">{v}</p>}
            </div>
          ))}
        </div>

        <section className="cc-card flex flex-wrap items-center gap-3 p-3.5">
          <label className="relative min-w-[220px] flex-1">
            <span className="sr-only">Search students</span>
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cc-muted)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email, ID or class" className="cc-input w-full pl-10" />
          </label>
          <label>
            <span className="sr-only">Class</span>
            <select value={grade} onChange={(e) => { setGrade(e.target.value); setSection(""); }} className="cc-input">
              <option value="">All classes</option>
              {grades.map((g) => <option key={g} value={g}>Class {g}</option>)}
              <option value="__none">No classroom</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Section</span>
            <select value={section} onChange={(e) => setSection(e.target.value)} disabled={grade === "__none" || sections.length === 0} className="cc-input disabled:opacity-50">
              <option value="">All sections</option>
              {sections.map((s) => <option key={s} value={s}>Section {s}</option>)}
            </select>
          </label>
          {filtered && <button type="button" onClick={clear} className="cc-btn cc-btn-ghost h-10 px-3 text-[12.5px]"><X size={14} /> Clear</button>}
          <span className="hidden text-[12.5px] text-[var(--cc-muted)] lg:inline">{rows ? `${list.length} shown` : ""}</span>
          <div className="relative ml-auto flex rounded-xl bg-[var(--cc-sunken)] p-1 ring-1 ring-[var(--cc-line)]" role="group" aria-label="Layout">
            {[["table", List, "Table"], ["cards", LayoutGrid, "Cards"]].map(([v, Icon, l]) => (
              <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} aria-label={l} className={`relative grid h-8 w-9 place-items-center rounded-lg transition-colors ${view === v ? "text-[var(--cc-indigo-ink)]" : "text-[var(--cc-muted)] hover:text-[var(--cc-text)]"}`}>
                {view === v && <motion.span layoutId="cc-view-pill" className="absolute inset-0 rounded-lg bg-white shadow-[var(--cc-shadow-1)] ring-1 ring-[var(--cc-line)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <Icon size={15} className="relative" />
              </button>
            ))}
          </div>
        </section>

        {error && <p role="alert" className="rounded-2xl border border-[rgba(217,61,66,.25)] bg-[var(--cc-red-soft)] p-4 text-sm text-[var(--cc-red)]">{error}</p>}

        {!rows && !error && (
          <section className="cc-card p-4" aria-busy="true" aria-label="Loading students">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 border-b border-[var(--cc-line)] py-3 last:border-0">
                <div className="cc-skel h-9 w-9" /><div className="flex-1"><div className="cc-skel h-3.5 w-40" /><div className="cc-skel mt-2 h-3 w-56" /></div><div className="cc-skel h-6 w-24" />
              </div>
            ))}
          </section>
        )}

        {rows && rows.length === 0 && (
          <section className="cc-card grid place-items-center overflow-hidden p-12 text-center">
            <span className="relative grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-[#efedfd] to-[#e2f5f4] text-[var(--cc-indigo)]">
              <UserRound size={28} />
            </span>
            <h2 className="cc-h2 mt-5">No students yet</h2>
            <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-[var(--cc-soft)]">Import an admission spreadsheet. The agent maps and checks every row, and creates the accounts only after you approve.</p>
            <Link to="/admin/student-import" className="cc-btn cc-btn-primary mt-6"><ScanLine size={16} /> Start an import</Link>
          </section>
        )}

        {rows && rows.length > 0 && list.length === 0 && (
          <section className="cc-card grid place-items-center p-10 text-center">
            <Search size={24} className="text-[var(--cc-muted)]" />
            <p className="mt-3 text-[14px] font-semibold text-[var(--cc-text)]">No student matches these filters</p>
            <button type="button" onClick={clear} className="cc-btn cc-btn-ghost mt-4 h-9 text-[12.5px]">Clear filters</button>
          </section>
        )}

        {list.length > 0 && view === "cards" && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {list.map((s, i) => {
              const [c, soft] = tone(s.grade);
              return (
                <motion.button
                  key={s.id}
                  type="button"
                  onClick={() => setOpen(s)}
                  className="cc-card cc-lift group flex items-center gap-3 p-4 text-left"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 24) * 0.025, duration: 0.45, ease }}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center text-[13px] font-bold transition-transform group-hover:scale-105" style={{ color: c, background: soft }}>{initials(s.name)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-[var(--cc-text)]">{s.name}</span>
                    <span className="block truncate text-[12px] text-[var(--cc-muted)]">{s.email}</span>
                    <span className={`cc-chip mt-2 ${s.classroom ? "good" : "warn"}`}>{s.classroom || "No classroom"}</span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        )}

        {list.length > 0 && view === "table" && (
          <section className="cc-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="cc-table min-w-[680px]">
                <thead>
                  <tr><th>Student</th><th>Student ID</th><th>Classroom</th><th>Status</th><th><span className="sr-only">Open</span></th></tr>
                </thead>
                <tbody>
                  {list.map((s) => {
                    const [c, soft] = tone(s.grade);
                    return (
                      <tr key={s.id} onClick={() => setOpen(s)} className="group cursor-pointer">
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="grid h-9 w-9 shrink-0 place-items-center text-[12px] font-bold" style={{ color: c, background: soft }}>{initials(s.name)}</span>
                            <div className="min-w-0">
                              <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(s); }} className="block truncate text-left font-semibold text-[var(--cc-text)] group-hover:text-[var(--cc-indigo-ink)]">{s.name}</button>
                              <span className="block truncate text-[12px] text-[var(--cc-muted)]">{s.email}</span>
                            </div>
                          </div>
                        </td>
                        <td><code className="cc-mono text-[12px] text-[var(--cc-soft)]">{s.id}</code></td>
                        <td>{s.classroom ? <span className="font-medium text-[var(--cc-text)]">{s.classroom}</span> : <span className="text-[var(--cc-muted)]">—</span>}</td>
                        <td><span className={`cc-chip ${s.classroom ? "good" : "warn"}`}>{s.classroom ? "Enrolled" : "Not placed"}</span></td>
                        <td className="text-right"><ChevronRight size={16} className="inline text-[var(--cc-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--cc-indigo)]" /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      <AnimatePresence>{open && <Profile student={open} API={API} auth={auth} onClose={() => setOpen(null)} />}</AnimatePresence>
    </AdminLayout>
  );
}

function Profile({ student, API, auth, onClose }) {
  const [fields, setFields] = useState(null);
  useEffect(() => {
    let live = true;
    axios.get(`${API}/onboarding/students/${encodeURIComponent(`lms-student:${student.id}`)}/custom-fields`, { headers: auth })
      .then((r) => live && setFields(r.data.customFields || []))
      .catch(() => live && setFields([]));
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => { live = false; window.removeEventListener("keydown", onKey); };
  }, [student.id, API, auth, onClose]);
  const values = Array.isArray(fields) ? fields : [];
  return (
    <motion.div className="fixed inset-0 z-50 flex justify-end bg-[rgba(27,36,56,.32)] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label={`Profile of ${student.name}`}
        className="cc-card m-3 w-full max-w-md overflow-y-auto !rounded-[24px] p-7"
        initial={{ x: 60, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 60, opacity: 0 }}
        transition={{ duration: 0.4, ease }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} aria-label="Close" className="float-right grid h-9 w-9 place-items-center rounded-xl text-[var(--cc-muted)] hover:bg-white/5 hover:text-white"><X size={18} /></button>
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[rgba(101,88,232,.14)] text-[20px] font-bold text-[var(--cc-gold)]">{initials(student.name)}</span>
        <h2 className="cc-display mt-4 text-[2.1rem] leading-none text-[var(--cc-navy)]">{student.name}</h2>
        <p className="mt-2 flex items-center gap-2 text-[13px] text-[var(--cc-soft)]"><Mail size={14} className="text-[var(--cc-gold)]" />{student.email}</p>
        <dl className="mt-6 space-y-3 text-[13px]">
          <div className="flex justify-between border-b border-[var(--cc-line)] pb-3"><dt className="text-[var(--cc-muted)]">Student ID</dt><dd className="cc-mono text-white">{student.id}</dd></div>
          <div className="flex justify-between border-b border-[var(--cc-line)] pb-3"><dt className="text-[var(--cc-muted)]">Classroom</dt><dd className="flex items-center gap-1.5 text-white"><School size={14} className="text-[var(--cc-gold)]" />{student.classroom || "Not placed"}</dd></div>
          <div className="flex justify-between border-b border-[var(--cc-line)] pb-3"><dt className="text-[var(--cc-muted)]">Admission status</dt><dd><span className={`cc-chip ${student.classroom ? "good" : "warn"}`}>{student.classroom ? "Enrolled in a classroom" : "Account created, no classroom"}</span></dd></div>
        </dl>
        <p className="cc-label mt-7">Additional details</p>
        {fields === null ? (
          <p className="mt-3 text-[13px] text-[var(--cc-muted)]">Loading…</p>
        ) : values.length === 0 ? (
          <p className="mt-3 text-[13px] text-[var(--cc-muted)]">No custom fields stored for this student.</p>
        ) : (
          <dl className="mt-3 space-y-2.5 text-[13px]">
            {values.map((f) => (
              <div key={f.key} className="flex justify-between gap-4 border-b border-dashed border-[var(--cc-line)] pb-2.5">
                <dt className="text-[var(--cc-muted)]">{f.label || f.key}{f.retired ? " (retired)" : ""}</dt>
                <dd className="text-right text-white">{f.value === null || f.value === undefined || f.value === "" ? "—" : String(f.value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </motion.aside>
    </motion.div>
  );
}
