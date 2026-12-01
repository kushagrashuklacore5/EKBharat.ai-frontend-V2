import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { motion, useReducedMotion } from "framer-motion";
import { Activity, ArrowRight, ArrowUpRight, BrainCircuit, Download, FileSpreadsheet, History, School, ScanLine, UserPlus, Users } from "lucide-react";
import AdminLayout from "../../components/AdminLayout";
import { useAuth } from "../../auth/auth";
import AiCore, { ParticleField } from "../../command/AiCore";
import { readHistory } from "../../command/history";

const ease = [0.16, 1, 0.3, 1];

function Counter({ to }) {
  const [v, setV] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (to == null) return undefined;
    if (reduce) { setV(to); return undefined; }
    let raf; const t0 = performance.now();
    const step = (now) => { const t = Math.min(1, (now - t0) / 1000); setV(Math.round(to * (1 - Math.pow(1 - t, 3)))); if (t < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, reduce]);
  return <>{to == null ? "—" : v}</>;
}

const ago = (iso) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
};
const STATE = {
  executed: ["Imported", "good"],
  approved: ["Approved, not run", "gold"],
  validated: ["Ready to approve", "cyan"],
  needs_review: ["Needs review", "warn"],
  failed: ["File rejected", "bad"],
};

/* The admin's command center: real numbers from the server, honest empty states. */
export default function Dashboard() {
  const { token, API, user } = useAuth();
  const auth = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const [students, setStudents] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [health, setHealth] = useState(null);
  const [notes, setNotes] = useState([]);
  const history = useMemo(readHistory, []);

  useEffect(() => {
    axios.get(`${API}/directory/students`, { headers: auth }).then((r) => setStudents(r.data.students || [])).catch((e) => setLoadError(e.response?.data?.error?.message || "Could not load students."));
    axios.get(`${API}/health`).then((r) => setHealth(r.data)).catch(() => setHealth(null));
    axios.get(`${API}/agent/notifications`, { headers: auth }).then((r) => setNotes(r.data.notifications || [])).catch(() => setNotes([]));
  }, [API, auth]);

  const stats = useMemo(() => {
    if (!students) return null;
    const by = {};
    for (const s of students) if (s.classroom) by[s.classroom] = (by[s.classroom] || 0) + 1;
    const placed = students.filter((s) => s.classroom).length;
    const rooms = Object.entries(by).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
    return { total: students.length, capped: students.length >= 500, placed, unplaced: students.length - placed, rooms, max: Math.max(1, ...rooms.map((r) => r[1])) };
  }, [students]);

  const downloadTemplate = async () => {
    try {
      const res = await axios.get(`${API}/onboarding/template`, { headers: auth, responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url; a.download = "student-import-template.xlsx";
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("The template could not be downloaded.");
    }
  };

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const ai = health?.ai;
  const mood = !health ? "idle" : ai?.configured ? "idle" : "warning";
  const lastImport = history[0];

  // KPI card. Each metric keeps one colour role: navy = school size, indigo = structure,
  // teal = placed/successful, amber = the latest action.
  const tile = (Icon, label, value, sub, delay, [c, soft], meter = null) => (
    <motion.div className="cc-card cc-lift overflow-hidden p-5" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.6, ease }}>
      <span aria-hidden="true" className="absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-60 blur-2xl" style={{ background: soft }} />
      <div className="relative flex items-center justify-between">
        <p className="text-[13px] font-medium text-[var(--cc-soft)]">{label}</p>
        <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ color: c, background: soft, boxShadow: `inset 0 0 0 1px ${c}26` }}><Icon size={17} /></span>
      </div>
      <p className="cc-kpi relative mt-4 text-[36px] text-[var(--cc-text)]">{value}</p>
      {meter !== null && (
        <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--cc-sunken)]">
          <motion.div className="h-full rounded-full" style={{ background: c }} initial={{ width: 0 }} animate={{ width: `${meter}%` }} transition={{ delay: delay + 0.3, duration: 1, ease }} />
        </div>
      )}
      {sub && <p className="relative mt-2 text-[12.5px] text-[var(--cc-muted)]">{sub}</p>}
    </motion.div>
  );

  return (
    <AdminLayout>
      <div className="mx-auto max-w-[1320px] space-y-6">
        <header>
          <p className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--cc-muted)]">
            <span>Workspace</span><span aria-hidden="true">/</span><span className="text-[var(--cc-text)]">Overview</span>
          </p>
          <h1 className="cc-display mt-2 text-[2.4rem] leading-[1.05] text-[var(--cc-navy)] sm:text-[2.75rem]">Overview</h1>
          <p className="mt-1.5 text-[14px] text-[var(--cc-soft)]">Your school’s admissions at a glance: students, classrooms and recent imports.</p>
        </header>

        {/* ── hero ── */}
        <section className="cc-stage relative grid items-center gap-6 overflow-hidden p-6 sm:p-9 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,.8fr)]">
          <div className="relative z-[1]">
            <h2 className="cc-display text-[2rem] leading-[1.08] text-[#26334a] sm:text-[2.4rem]">{greet}, {user?.name?.split(" ")[0] || "there"}.</h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[var(--cc-soft)]">
              {!health ? "Connecting to the onboarding agent…" : ai?.configured
                ? <>Your onboarding agent is online. <span className="cc-mono text-[#6558E8]">Enterprise AI Mapping</span> is active; every import still waits for your approval.</>
                : <>AI column mapping is off right now ({ai?.reason || "not configured"}). Exact header matching and manual mapping still work, and every import still waits for your approval.</>}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/admin/student-import" className="cc-btn cc-btn-warm h-12 pl-6 pr-5 text-[14.5px]"><ScanLine size={17} /> Import students <ArrowRight size={16} className="cc-arrow" aria-hidden="true" /></Link>
              <Link to="/admin/students" className="cc-btn cc-btn-ghost h-12"><Users size={16} className="text-[#6558E8]" /> View students <ArrowUpRight size={15} className="cc-arrow cc-arrow-up text-[#778198]" aria-hidden="true" /></Link>
              <button type="button" onClick={downloadTemplate} className="cc-btn cc-btn-ghost h-12"><Download size={16} className="text-[#19A7A0]" /> Template</button>
            </div>
          </div>
          <div className="cc-viz relative grid h-[280px] place-items-center">
            <ParticleField color="#6558E8" density={0.8} />
            <AiCore mood={mood} size={240} />
            <span className={`cc-chip absolute bottom-2 ${ai?.configured ? "good" : health ? "warn" : ""}`}>
              <BrainCircuit size={13} /> {!health ? "Checking status" : ai?.configured ? "AI mapping online" : "AI mapping offline"}
            </span>
          </div>
        </section>

        {loadError && <p role="alert" className="rounded-2xl border border-[rgba(217,61,66,.25)] bg-[var(--cc-red-soft)] p-4 text-sm text-[var(--cc-red)]">{loadError}</p>}

        {/* ── numbers ── */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {tile(Users, "Students", stats ? <>{<Counter to={stats.total} />}{stats.capped ? "+" : ""}</> : "—", stats?.capped ? "Showing the latest 500" : "in your school", 0.05, ["#26334a", "#e9ecf3"])}
          {tile(School, "Classrooms", stats ? <Counter to={stats.rooms.length} /> : "—", "with at least one student", 0.1, ["#6558e8", "#efedfd"])}
          {tile(UserPlus, "Placed", stats ? <Counter to={stats.placed} /> : "—", stats && stats.total ? `${Math.round((stats.placed / stats.total) * 100)}% have a classroom` : "students in a classroom", 0.15, ["#16a6a1", "#e2f5f4"], stats && stats.total ? (stats.placed / stats.total) * 100 : null)}
          {tile(Activity, "Last import", lastImport ? <Counter to={lastImport.totals ? (lastImport.totals.created ?? 0) : (lastImport.rows ?? 0)} /> : "—", lastImport ? `${lastImport.totals ? "students created" : `rows · ${(STATE[lastImport.state] || [lastImport.state])[0].toLowerCase()}`} · ${ago(lastImport.updatedAt)}` : "No import from this browser yet", 0.2, ["#d99a1e", "#fdf3de"])}
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,.75fr)]">
          {/* ── classroom overview ── */}
          <section className="cc-card p-6">
            <div className="mb-5 flex items-end justify-between">
              <div>
                <p className="cc-label">Classroom overview</p>
                <h2 className="cc-h2 mt-1">Where your students are</h2>
              </div>
              {stats?.unplaced > 0 && <span className="cc-chip warn">{stats.unplaced} without a classroom</span>}
            </div>
            {!stats ? (
              <p className="text-[13px] text-[var(--cc-muted)]">Loading…</p>
            ) : stats.rooms.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--cc-line2)] p-8 text-center">
                <School className="mx-auto text-[var(--cc-muted)]" size={28} />
                <p className="mt-3 text-[14px] text-white">No classrooms have students yet</p>
                <p className="mt-1 text-[12.5px] text-[var(--cc-muted)]">Import a spreadsheet with class and section columns and students will be placed automatically.</p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {stats.rooms.map(([name, n], i) => (
                  <li key={name} className="grid grid-cols-[120px_minmax(0,1fr)_40px] items-center gap-3 text-[13px]">
                    <span className="truncate text-[var(--cc-soft)]" title={name}>{name}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-[var(--cc-sunken)]">
                      <motion.span className="block h-full rounded-full bg-gradient-to-r from-[#6558E8] via-[#3985F6] to-[#19A7A0]" initial={{ width: 0 }} animate={{ width: `${(n / stats.max) * 100}%` }} transition={{ delay: 0.2 + i * 0.05, duration: 0.9, ease }} />
                    </span>
                    <span className="cc-mono text-right text-white">{n}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ── activity ── */}
          <section className="cc-card flex flex-col p-6">
            <p className="cc-label">Agent activity</p>
            <h2 className="cc-h2 mt-1">Latest events</h2>
            {notes.length === 0 ? (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-dashed border-[var(--cc-line2)] p-4">
                <Activity size={18} className="mt-0.5 shrink-0 text-[var(--cc-muted)]" />
                <p className="text-[13px] leading-relaxed text-[var(--cc-muted)]">No agent events since the server started. Uploads and approvals made through the AI Copilot appear here.</p>
              </div>
            ) : (
              <ol className="mt-5 space-y-3 border-l border-[var(--cc-line2)] pl-4">
                {notes.slice(0, 6).map((n) => (
                  <li key={n.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[var(--cc-indigo)] ring-4 ring-[var(--cc-indigo-soft)]" />
                    <p className="text-[13px] font-semibold text-white">{n.title}</p>
                    <p className="text-[12.5px] text-[var(--cc-muted)]">{n.message}</p>
                    <p className="cc-mono mt-0.5 text-[10.5px] text-[var(--cc-muted)] opacity-70">{ago(n.createdAt)}</p>
                  </li>
                ))}
              </ol>
            )}
            <div className="mt-auto pt-6">
              <p className="cc-label">System status</p>
              <ul className="mt-3 divide-y divide-[var(--cc-line)] rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-sunken)] text-[13px]">
                {[
                  ["AI column mapping", !health ? null : ai?.configured ? "On · Active" : "Off", !health ? "" : ai?.configured ? "good" : "warn"],
                  ["Setup emails", !health ? null : typeof health.email === "string" ? health.email.replace(/\s*\(.*$/, "").replace(/^./, (c) => c.toUpperCase()) : health.email?.mode || "—", "cyan"],
                  ["Human approval", "Required for every import", "ai"],
                ].map(([k, v, tone]) => (
                  <li key={k} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="text-[var(--cc-soft)]">{k}</span>
                    {v === null ? <span className="cc-skel h-5 w-20" /> : <span className={`cc-chip ${tone} max-w-[60%] truncate`} title={String(v)}>{v}</span>}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          {/* ── import history ── */}
          <section className="cc-card p-6">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="cc-label">Import history</p>
                <h2 className="cc-h2 mt-1">Recent imports</h2>
              </div>
              <History size={18} className="text-[var(--cc-gold)]" />
            </div>
            <p className="mt-2 text-[12px] text-[var(--cc-muted)]">Imports started from this browser.</p>
            {history.length === 0 ? (
              <Link to="/admin/student-import" className="mt-5 flex items-center justify-between rounded-2xl border border-dashed border-[var(--cc-line2)] p-5 text-[13.5px] text-[var(--cc-soft)] transition-colors hover:border-[rgba(101,88,232,.5)]">
                No imports yet. Start your first one. <ArrowRight size={16} className="text-[var(--cc-gold)]" />
              </Link>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--cc-line)]">
                {history.slice(0, 6).map((h) => {
                  const refused = h.totals && !(h.totals.created > 0) && h.totals.failed > 0;
                  const [label, tone] = refused ? ["Nothing new created", "warn"] : STATE[h.state] || [h.state, ""];
                  return (
                    <li key={h.jobId} className="flex items-center gap-3 py-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[rgba(22,166,161,.1)] text-[var(--cc-green)]"><FileSpreadsheet size={16} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] text-white" title={h.fileName}>{h.fileName || "Spreadsheet"}</p>
                        <p className="text-[12px] text-[var(--cc-muted)]">{h.rows} rows{h.totals ? ` · ${h.totals.created ?? 0} created${h.totals.failed ? ` · ${h.totals.failed} failed` : ""}` : ""} · {ago(h.updatedAt)}</p>
                      </div>
                      <span className={`cc-chip ${tone}`}>{label}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* ── recently added students ── */}
          <section className="cc-card p-6">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="cc-label">Newest students</p>
                <h2 className="cc-h2 mt-1">Recently added</h2>
              </div>
              <Link to="/admin/students" className="text-[12.5px] font-semibold text-[var(--cc-gold)] hover:underline">All students →</Link>
            </div>
            {!students ? (
              <p className="mt-4 text-[13px] text-[var(--cc-muted)]">Loading…</p>
            ) : students.length === 0 ? (
              <p className="mt-4 text-[13px] text-[var(--cc-muted)]">No students yet. Import an Excel file to add some.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--cc-line)]">
                {students.slice(0, 6).map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center bg-[rgba(101,88,232,.12)] text-[12px] font-bold text-[var(--cc-gold)]">{(s.name || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] text-white">{s.name}</p>
                      <p className="truncate text-[12px] text-[var(--cc-muted)]">{s.email}</p>
                    </div>
                    <span className={`cc-chip ${s.classroom ? "" : "warn"}`}>{s.classroom || "No classroom"}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AdminLayout>
  );
}
