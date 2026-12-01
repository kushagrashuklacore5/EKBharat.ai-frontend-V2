import { useRef } from "react";
import { CopyX, Database, Fingerprint, KeyRound, ListChecks, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { useCycle, useInView, useReducedMotion } from "./hooks";

/*
 * Every claim maps to code in the product:
 *  validation .............. validate_records (backend/src/validation)
 *  plan fingerprint ........ computeExecutionPlanHash — SHA-256 (backend/src/agent/agentDurableStore.js)
 *  admin-only approval ..... POST /api/agent/approve, role === 'admin', PLAN_HASH_MISMATCH (onboardingAgentRouter.js)
 *  single-use .............. recordAuthenticatedApproval invalidates older approvals; acquireApprovalForExecution ACTIVE → CONSUMING
 *  duplicates .............. detect_duplicates + in-file duplicate flagging
 */

const CHAIN = [
  { Icon: ListChecks, t: "Validate", d: "rows checked first" },
  { Icon: KeyRound, t: "Plan", d: "rows · mappings · count" },
  { Icon: Fingerprint, t: "Fingerprint", d: "SHA-256 of the plan" },
  { Icon: UserCheck, t: "Admin approves", d: "signed-in administrator" },
  { Icon: Lock, t: "Single use", d: "approval consumed once" },
  { Icon: Database, t: "Import", d: "accounts created" },
];

const POINTS = [
  { Icon: Fingerprint, t: "Secure execution plan", d: "Before anything is written, the agent assembles the rows, mappings and import count into one plan and fingerprints it with SHA-256." },
  { Icon: ShieldCheck, t: "Cryptographic verification", d: "Approvals are bound to that fingerprint. An approval submitted for a different fingerprint is rejected (plan hash mismatch)." },
  { Icon: UserCheck, t: "Explicit human approval", d: "Only an authenticated administrator can approve. A new approval invalidates earlier ones, and every approval is stored with who, which version and when." },
  { Icon: ListChecks, t: "Validation before execution", d: "Required fields, formats and allowed values are checked first; failing rows are excluded from the plan and reported." },
  { Icon: CopyX, t: "Controlled import operations", d: "Existing students are skipped, classrooms are created only with authorisation, and each approval is consumed by a single execution." },
];

export default function SecurityVault() {
  const ref = useRef(null);
  const inView = useInView(ref);
  const reduced = useReducedMotion();
  const lit = useCycle(CHAIN.length + 2, 900, inView && !reduced);
  const on = (i) => reduced || i < lit;

  return (
    <div ref={ref} className="grid items-start gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
      {/* chain of custody */}
      <div data-reveal className="relative rounded-[28px] border border-white/10 bg-white/[0.03] p-6 sm:p-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/40">chain of custody</p>
        <ol className="relative mt-6 space-y-3">
          <span className="absolute bottom-6 left-[23px] top-6 w-px bg-white/10" aria-hidden="true" />
          <span
            className="absolute left-[23px] top-6 w-px bg-gradient-to-b from-lp-cobalt via-[#9db2ff] to-[#6fd3a5] transition-[height] duration-700"
            style={{ height: `calc((100% - 48px) * ${Math.min(1, Math.max(0, (reduced ? CHAIN.length : lit) - 1) / (CHAIN.length - 1))})` }}
            aria-hidden="true"
          />
          {CHAIN.map(({ Icon, t, d }, i) => (
            <li key={t} className="relative flex items-center gap-4">
              <span
                className={`relative z-10 grid size-12 shrink-0 place-items-center rounded-2xl border transition-all duration-500 ${
                  on(i) ? (i === 3 ? "border-lp-amber bg-lp-amber text-white shadow-[0_0_24px_rgba(200,144,46,0.5)]" : "border-lp-cobalt bg-lp-cobalt text-white shadow-[0_0_24px_rgba(47,91,255,0.45)]") : "border-white/10 bg-white/[0.04] text-white/40"
                }`}
              >
                <Icon size={19} aria-hidden="true" />
              </span>
              <span>
                <span className={`block text-[15px] font-semibold transition-colors duration-500 ${on(i) ? "text-white" : "text-white/45"}`}>{t}</span>
                <span className="block font-mono text-[11.5px] text-white/45">{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <ul className="space-y-1">
        {POINTS.map(({ Icon, t, d }, i) => (
          <li key={t} data-reveal={String(i % 3)} className="group flex gap-5 rounded-2xl p-4 transition-colors hover:bg-white/[0.04]">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-[#9db2ff] transition-colors group-hover:bg-lp-cobalt group-hover:text-white">
              <Icon size={19} aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-[17px] font-semibold text-white">{t}</h3>
              <p className="mt-1 text-[14.5px] leading-relaxed text-white/60">{d}</p>
            </div>
          </li>
        ))}
        <li className="px-4 pt-3 text-[12.5px] text-white/35">No certifications are claimed. These safeguards describe the product’s import workflow.</li>
      </ul>
    </div>
  );
}
