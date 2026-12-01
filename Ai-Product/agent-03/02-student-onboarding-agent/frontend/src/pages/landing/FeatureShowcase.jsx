import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Fingerprint, Lock } from "lucide-react";

/* Sticky scroll showcase: the visual on the left follows the feature being read on the right. */

const FEATURES = [
  {
    k: "map",
    t: "Autonomous semantic column mapping",
    d: "Understands that “Std”, “Class”, “Grade” and “Standard” mean the same thing. Exact matches first, AI suggestions for the rest — each checked by a mapping guard before it’s used.",
    V: MapVisual,
  },
  {
    k: "heal",
    t: "Intelligent data healing",
    d: "Names get consistent capitalisation, phone numbers lose spaces and +91 prefixes, day-first dates become ISO, emails are trimmed and lower-cased. Anything it can’t safely fix is flagged.",
    V: HealVisual,
  },
  {
    k: "custom",
    t: "Persistent custom fields",
    d: "School-specific columns like House or Transport Mode become approved custom fields — stored, and recognised automatically on every future import.",
    V: CustomVisual,
  },
  {
    k: "class",
    t: "Classroom provisioning",
    d: "Before importing, the agent checks which classes exist. Missing ones are created idempotently — and only when an administrator authorises it.",
    V: ClassVisual,
  },
  {
    k: "dup",
    t: "Duplicate prevention",
    d: "Repeated rows inside the file are flagged, and students who already have an account are skipped — re-uploading a sheet never creates a second account.",
    V: DupVisual,
  },
  {
    k: "plan",
    t: "Fingerprinted execution plans",
    d: "Every import is described by a plan of rows, mappings and counts, fingerprinted with SHA-256. Approval is bound to that fingerprint and consumed by a single execution.",
    V: PlanVisual,
  },
];

export default function FeatureShowcase() {
  const [active, setActive] = useState(0);
  const items = useRef([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number(e.target.dataset.idx));
        });
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    items.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const A = FEATURES[active];
  return (
    <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
      {/* sticky visual (desktop) */}
      <div className="hidden lg:block">
        <div className="sticky top-24">
          <div className="lp-sheet relative grid h-[520px] place-items-center overflow-hidden !rounded-[28px] p-10">
            <div className="lp-dots pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
            <div key={A.k} className="lp-in relative w-full" aria-hidden="true">
              <A.V />
            </div>
            <p className="absolute bottom-5 left-6 font-mono text-[11.5px] uppercase tracking-[0.16em] text-lp-faint">
              {String(active + 1).padStart(2, "0")} / 06 · {A.t}
            </p>
          </div>
        </div>
      </div>

      <ol>
        {FEATURES.map((f, i) => (
          <li
            key={f.k}
            ref={(el) => (items.current[i] = el)}
            data-idx={i}
            className={`flex min-h-[46vh] flex-col justify-center border-t border-lp-ink/10 py-10 transition-opacity duration-500 lg:min-h-[62vh] ${i === active ? "lg:opacity-100" : "lg:opacity-35"}`}
          >
            <p className="font-mono text-[12px] text-lp-cobalt">{String(i + 1).padStart(2, "0")}</p>
            <h3 className="mt-2 font-display text-[2.1rem] leading-[1.05] text-lp-ink sm:text-[2.5rem]">{f.t}</h3>
            <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-lp-muted">{f.d}</p>
            <div className="lp-sheet mt-8 p-6 lg:hidden" aria-hidden="true">
              <f.V />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ───────── visuals ───────── */

function MapVisual() {
  const syn = ["Std", "Class", "Grade", "Standard"];
  return (
    <div className="mx-auto grid max-w-md grid-cols-[1fr_80px_auto] items-center">
      <ul className="space-y-3">
        {syn.map((s, i) => (
          <li key={s} className="lp-pop rounded-xl border border-lp-ink/10 bg-lp-card px-4 py-3 font-mono text-[13px] text-lp-ink shadow-[0_8px_18px_-14px_rgba(17,19,24,0.5)]" style={{ animationDelay: `${i * 0.1}s` }}>
            {s}
          </li>
        ))}
      </ul>
      <svg viewBox="0 0 80 200" className="h-[200px] w-full">
        {[25, 75, 125, 175].map((y, i) => (
          <path key={y} d={`M0 ${y} C 45 ${y}, 40 100, 80 100`} fill="none" stroke="#2f5bff" strokeWidth="1.8" pathLength="1" className="lp-draw" style={{ animationDelay: `${0.2 + i * 0.12}s` }} />
        ))}
      </svg>
      <span className="lp-pop rounded-2xl bg-lp-ink px-5 py-4 font-mono text-[15px] font-semibold text-white shadow-[0_20px_40px_-18px_rgba(17,19,24,0.8)]" style={{ animationDelay: ".7s" }}>
        className
      </span>
    </div>
  );
}

function HealVisual() {
  const rows = [
    ["fullName", "rahul  verma", "Rahul Verma"],
    ["phone", "+91 98765-43210", "9876543210"],
    ["dob", "07/03/2014", "2014-03-07"],
    ["email", " Riya.Iyer@School.IN", "riya.iyer@school.in"],
  ];
  return (
    <ul className="mx-auto max-w-md space-y-3">
      {rows.map(([f, a, b], i) => (
        <li key={f} className="lp-pop rounded-2xl border border-lp-ink/10 bg-lp-card p-4" style={{ animationDelay: `${i * 0.12}s` }}>
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-lp-faint">{f}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 font-mono text-[13px]">
            <span className="text-lp-red line-through decoration-lp-red/50">{a}</span>
            <ArrowRight size={13} className="text-lp-faint" />
            <span className="font-semibold text-lp-green">{b}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

function CustomVisual() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      {[
        ["This term", "House → custom:house", "created · approved", "border-dashed border-lp-amber/60 bg-lp-amberSoft/60", "text-[#8a5f14]"],
        ["Next term", "House", "recognised automatically", "border-lp-cobalt/30 bg-lp-cobaltSoft/70", "text-lp-cobalt"],
      ].map(([when, f, s, box, tone], i) => (
        <div key={when} className="lp-pop" style={{ animationDelay: `${i * 0.25}s` }}>
          <p className="font-mono text-[11px] uppercase tracking-wider text-lp-faint">{when}</p>
          <div className={`mt-1.5 flex items-center justify-between rounded-2xl border-2 px-5 py-4 ${box}`}>
            <span className="font-mono text-[14px] font-semibold text-lp-ink">{f}</span>
            <span className={`flex items-center gap-1.5 font-mono text-[12px] ${tone}`}>
              <Check size={13} strokeWidth={3} /> {s}
            </span>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2 pt-2">
        {["Transport Mode", "Previous School", "Hostel", "Bus Route"].map((t) => (
          <span key={t} className="rounded-full bg-lp-ink/[0.06] px-3 py-1 font-mono text-[11.5px] text-lp-ink2">{t}</span>
        ))}
      </div>
    </div>
  );
}

function ClassVisual() {
  return (
    <div className="mx-auto grid max-w-md grid-cols-3 gap-3">
      {["6-A", "6-B", "7-A", "7-B", "8-A"].map((c, i) => (
        <span key={c} className="lp-pop rounded-2xl border border-lp-ink/10 bg-lp-card py-6 text-center font-mono text-[16px] font-semibold text-lp-ink" style={{ animationDelay: `${i * 0.06}s` }}>
          {c}
        </span>
      ))}
      <span className="lp-pop relative rounded-2xl border-2 border-dashed border-lp-cobalt bg-lp-cobaltSoft py-6 text-center font-mono text-[16px] font-semibold text-lp-cobalt" style={{ animationDelay: ".4s" }}>
        8-B
        <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-lp-cobalt text-[14px] text-white">+</span>
      </span>
      <p className="col-span-3 mt-2 text-center font-mono text-[12px] text-lp-muted">exists? checked first · created only with approval</p>
    </div>
  );
}

function DupVisual() {
  return (
    <div className="relative mx-auto h-[250px] max-w-md">
      <div className="lp-pop absolute left-0 right-12 top-2 rounded-2xl border border-lp-ink/10 bg-lp-card p-5 shadow-[0_16px_32px_-22px_rgba(17,19,24,0.6)]">
        <p className="font-mono text-[10.5px] uppercase tracking-wider text-lp-faint">incoming · row 5</p>
        <p className="mt-1.5 text-[16px] font-semibold text-lp-ink">Vihaan Reddy</p>
        <p className="font-mono text-[12.5px] text-[#8a5f14] underline decoration-lp-amber decoration-2 underline-offset-4">vihaan.reddy@example.edu</p>
      </div>
      <div className="lp-pop absolute bottom-2 left-12 right-0 rounded-2xl border border-lp-amber/50 bg-lp-amberSoft p-5 shadow-[0_16px_32px_-22px_rgba(17,19,24,0.6)]" style={{ animationDelay: ".25s" }}>
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-[#8a5f14]">already in LMS</p>
          <span className="rounded-full bg-lp-amber px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">skip</span>
        </div>
        <p className="mt-1.5 font-mono text-[12.5px] text-[#8a5f14]">vihaan.reddy@example.edu</p>
      </div>
    </div>
  );
}

function PlanVisual() {
  return (
    <div className="mx-auto max-w-md space-y-3">
      <div className="lp-pop rounded-2xl bg-lp-night p-5 font-mono text-[12px] leading-relaxed text-white/75">
        {"{"} willImport: <span className="text-[#6fd3a5]">6</span>, rows: […], mappings: […] {"}"}
      </div>
      <div className="lp-pop flex items-center gap-3 rounded-2xl border border-lp-ink/10 bg-lp-card p-5" style={{ animationDelay: ".2s" }}>
        <Fingerprint size={26} className="shrink-0 text-lp-cobalt" />
        <p className="break-all font-mono text-[12px] text-lp-cobalt">3f9a5e07b2d41c8a6e90f1d27c35b84a…a2b7c21e</p>
      </div>
      <div className="lp-pop flex items-center gap-3 rounded-2xl bg-lp-amberSoft p-5 ring-1 ring-lp-amber/40" style={{ animationDelay: ".4s" }}>
        <Lock size={22} className="shrink-0 text-lp-amber" />
        <p className="text-[14px] font-semibold text-lp-ink">Approved once, by an administrator, for exactly this plan.</p>
      </div>
    </div>
  );
}
