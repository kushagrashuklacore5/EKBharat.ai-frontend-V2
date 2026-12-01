import { CheckCircle2, ClipboardCheck, Copy, FileSearch, FileSignature, GitMerge, Rocket, ShieldCheck, UserCheck, Users, XCircle } from "lucide-react";
import AiCore, { MOOD_COLOR, ParticleField } from "./AiCore";

/* Each stage has its own icon, colour and one-line purpose. Colours stay inside the system:
   sky = reading, indigo = AI reasoning, teal = verification, amber = human attention, lavender = structure. */
export const STAGE_META = {
  file: { Icon: FileSearch, c: "#3985F6", what: "Reads the workbook: sheets, headers and row count." },
  mapping: { Icon: GitMerge, c: "#6558E8", what: "Matches every header to a student field, with guard checks." },
  validation: { Icon: ClipboardCheck, c: "#19A7A0", what: "Checks each row: required values, emails, phones, dates." },
  duplicates: { Icon: Copy, c: "#E98772", what: "Finds repeated emails in the file; existing accounts are checked at run time." },
  classrooms: { Icon: Users, c: "#3985F6", what: "Places students by class and section; missing rooms are reported." },
  plan: { Icon: FileSignature, c: "#6558E8", what: "Freezes the exact mapping and row count for approval." },
  approval: { Icon: UserCheck, c: "#F2B84B", what: "Nothing is written until an administrator approves." },
  execution: { Icon: Rocket, c: "#16A36A", what: "Creates accounts without duplicating existing students." },
  report: { Icon: ShieldCheck, c: "#19A7A0", what: "Per-row outcome: created, already existed, placed, failed." },
};
export const STATE_TEXT = { pending: "Pending", active: "In progress", waiting: "Waiting for you", done: "Completed", warning: "Needs attention", failed: "Failed", skipped: "Not used" };
const STATE_CHIP = { done: "good", active: "ai", waiting: "warn", warning: "warn", failed: "bad" };

/*
 * The central AI core surrounded by the nine stages. Node states come from deriveWorkflow();
 * links light up between completed stages and flow towards the stage in progress.
 */
export default function Constellation({ nodes, mood, onSelect }) {
  const n = nodes.length;
  const pos = nodes.map((_, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return [50 + Math.cos(a) * 40, 50 + Math.sin(a) * 39];
  });
  const lit = (s) => s === "done";
  const streaming = mood === "receiving" || mood === "analysing" || mood === "processing";
  const doneCount = nodes.filter((x) => x.state === "done").length;
  const R = 46, C = 2 * Math.PI * R;

  return (
    <>
      <div className="relative mx-auto hidden aspect-[1/0.94] w-full max-w-[660px] sm:block">
        <ParticleField stream={streaming} color={MOOD_COLOR[mood]} density={streaming ? 1.3 : 0.55} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {pos.map(([x, y], i) => {
            if (i === n - 1) return null;
            const [x2, y2] = pos[i + 1];
            const a = nodes[i].state, b = nodes[i + 1].state;
            const cls = lit(a) && b === "active" ? "flow" : lit(a) && b === "waiting" ? "wait" : lit(a) && lit(b) ? "lit" : "";
            return <line key={i} x1={x} y1={y} x2={x2} y2={y2} className={`cc-link ${cls}`} vectorEffect="non-scaling-stroke" />;
          })}
          {pos.map(([x, y], i) => {
            const s = nodes[i].state;
            if (s !== "active" && s !== "waiting" && s !== "warning") return null;
            return <line key={`s${i}`} x1="50" y1="50" x2={x} y2={y} className={`cc-link ${s === "active" ? "flow" : "wait"}`} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        {/* overall progress ring around the core: completed stages / 9 */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <svg viewBox="0 0 100 100" className="absolute -inset-[22px] h-[calc(100%+44px)] w-[calc(100%+44px)] -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(101,88,232,.12)" strokeWidth="1.2" />
            <circle cx="50" cy="50" r={R} fill="none" stroke="url(#cc-prog)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - doneCount / n)} style={{ transition: "stroke-dashoffset 1s cubic-bezier(.16,1,.3,1)" }} />
            <defs>
              <linearGradient id="cc-prog" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6558E8" /><stop offset="1" stopColor="#19A7A0" /></linearGradient>
            </defs>
          </svg>
          <AiCore mood={mood} size={176} />
          <span className="cc-mono absolute -bottom-9 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10.5px] text-[#778198]">{doneCount} / {n} stages</span>
        </div>
        {nodes.map((node, i) => {
          const { Icon, c, what } = STAGE_META[node.id];
          const below = pos[i][1] < 50;
          return (
            <button
              key={node.id}
              type="button"
              className="cc-node"
              data-state={node.state}
              style={{ left: `${pos[i][0]}%`, top: `${pos[i][1]}%` }}
              onClick={() => onSelect?.(node.id)}
              aria-label={`Stage ${i + 1}, ${node.title}: ${STATE_TEXT[node.state]}${node.detail ? `. ${node.detail}` : ""}`}
            >
              <span className="disc" style={{ "--c": c }}>
                <span className="cc-r" />
                {node.state === "done" ? <CheckCircle2 size={20} /> : node.state === "failed" ? <XCircle size={20} /> : <Icon size={19} />}
                <span className="num">{i + 1}</span>
              </span>
              <span className="name">{node.title}</span>
              {node.detail && <span className="det">{node.detail}</span>}
              <span className="pop" style={below ? undefined : { top: "auto", bottom: "calc(100% + 2px)" }} aria-hidden="true">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#26334a]">{i + 1}. {node.title}</span>
                  <span className={`cc-chip ${STATE_CHIP[node.state] || ""}`}>{STATE_TEXT[node.state]}</span>
                </span>
                <span className="mt-2 block text-[11.5px] leading-snug text-[#4d5873]">{what}</span>
                {node.detail && <span className="mt-2 block border-t border-[#e5e8f0] pt-2 text-[11.5px] text-[#778198]">Now: {node.detail}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {/* phones: the same stages as a vertical track */}
      <div className="sm:hidden">
        <div className="relative mx-auto mb-4 grid h-[170px] place-items-center">
          <ParticleField stream={streaming} color={MOOD_COLOR[mood]} density={0.5} />
          <AiCore mood={mood} size={150} />
        </div>
        <ol className="relative space-y-1.5 before:absolute before:bottom-4 before:left-[19px] before:top-4 before:w-px before:bg-[rgba(101,88,232,.18)]">
          {nodes.map((node, i) => {
            const { Icon, c } = STAGE_META[node.id];
            return (
              <li key={node.id}>
                <button type="button" onClick={() => onSelect?.(node.id)} className="cc-node !static !w-full !translate-x-0 !translate-y-0 !flex-row !items-center !gap-3 !text-left" data-state={node.state}>
                  <span className="disc shrink-0 !h-10 !w-10 !rounded-xl" style={{ "--c": c }}>{node.state === "done" ? <CheckCircle2 size={17} /> : <Icon size={16} />}</span>
                  <span className="min-w-0">
                    <span className="name block">{i + 1}. {node.title}</span>
                    <span className="block text-[11px] text-[#778198]">{STATE_TEXT[node.state]}{node.detail ? ` · ${node.detail}` : ""}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
