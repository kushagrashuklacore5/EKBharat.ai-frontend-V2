import { useRef } from "react";
import { Copy, FileStack, Heading, Keyboard, MousePointerClick, TriangleAlert } from "lucide-react";
import FitStage from "./FitStage";
import { useReducedMotion, useScrollProgress } from "./hooks";

/*
 * Scroll-driven transformation: scattered, inconsistent spreadsheet fragments
 * (progress 0) settle into one clean, validated table (progress 1).
 * Values follow what the agent really does: names title-cased, DD/MM/YYYY → ISO,
 * phone separators and +91 removed, invalid email flagged, duplicate removed.
 */

const W = 980;
const H = 400;
const COL_X = [40, 260, 380, 540, 720];
const COL_W = [210, 110, 150, 170, 220];

const HEADERS = [
  { messy: "Name of Child", clean: "fullName", from: [60, 30, -8] },
  { messy: "Std / Class", clean: "className", from: [300, 6, 6] },
  { messy: "D.O.B", clean: "dob", from: [470, 52, -5] },
  { messy: "Mobile no.", clean: "phone", from: [640, 14, 9] },
  { messy: "E-mail ID", clean: "email", from: [810, 46, -7] },
];

// [messy, clean, state] — state: ok | heal | bad
const ROWS = [
  { from: [20, 150, 5], cells: [["rahul  verma", "Rahul Verma", "heal"], ["7", "7-A", "ok"], ["14-03-2013", "2013-03-14", "heal"], ["+91 98111 22334", "9811122334", "heal"], ["rahul.v@mail.com", "rahul.v@mail.com", "ok"]] },
  { from: [260, 250, -4], cells: [["MEERA PILLAI", "Meera Pillai", "heal"], ["7", "7-B", "ok"], ["2013/05/02", "2013-05-02", "heal"], ["9822 113 344", "9822113344", "heal"], ["meera.p@@mail", "invalid email", "bad"]] },
  { from: [520, 180, 7], cells: [["Arjun Singh", "Arjun Singh", "ok"], ["8", "8-A", "ok"], ["09/08/2012", "2012-08-09", "heal"], ["09876543210", "9876543210", "heal"], ["arjun.s@mail.com", "arjun.s@mail.com", "ok"]] },
  { from: [600, 310, -9], dup: true, cells: [["Rahul Verma", "Rahul Verma", "ok"], ["7", "7-A", "ok"], ["14/03/2013", "2013-03-14", "ok"], ["9811122334", "9811122334", "ok"], ["rahul.v@mail.com", "rahul.v@mail.com", "ok"]] },
];

const PROBLEMS = [
  { Icon: FileStack, t: "Multiple spreadsheets", d: "Every desk exports its own file." },
  { Icon: Heading, t: "Inconsistent columns", d: "“Std”, “Class”, “Grade” — same field." },
  { Icon: MousePointerClick, t: "Manual mapping", d: "Columns matched by hand, every term." },
  { Icon: TriangleAlert, t: "Invalid records", d: "Broken emails, mixed date formats." },
  { Icon: Copy, t: "Duplicate students", d: "The same child, uploaded twice." },
  { Icon: Keyboard, t: "Repetitive admin", d: "Hours of copy-paste per intake." },
];

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - Math.pow(1 - t, 3);

export default function ProblemMorph() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const raw = useScrollProgress(ref, 0.9, 0.55);
  const p = reduced ? 1 : raw;
  const clean = p > 0.55;

  const place = (from, toX, toY, local) => {
    const t = ease(Math.min(1, Math.max(0, local)));
    return {
      transform: `translate(${lerp(from[0], toX, t)}px, ${lerp(from[1], toY, t)}px) rotate(${lerp(from[2], 0, t)}deg)`,
    };
  };

  return (
    <div className="space-y-10">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3 lg:grid-cols-6 lg:gap-x-5">
        {PROBLEMS.map(({ Icon, t, d }, i) => (
          <li key={t} data-reveal={String(i % 3)} className="flex gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-lp-ink/10 bg-lp-card text-lp-ink">
              <Icon size={16} aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[14.5px] font-semibold text-lp-ink">{t}</span>
              <span className="block text-[13.5px] leading-snug text-lp-muted">{d}</span>
            </span>
          </li>
        ))}
      </ul>

      <div ref={ref} data-reveal="1">
        <div className="lp-sheet relative overflow-hidden p-4 sm:p-6">
          <div className="flex items-center justify-between font-mono text-[11.5px]">
            <span className={`transition-colors duration-500 ${clean ? "text-lp-green" : "text-lp-red"}`}>{clean ? "● one structured table" : "● 4 files · 5 formats · 0 consistency"}</span>
            <span className="text-lp-faint">scroll to transform</span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-lp-ink/[0.06]">
            <div className="h-full rounded-full bg-gradient-to-r from-lp-red via-lp-amber to-lp-green" style={{ width: `${p * 100}%` }} />
          </div>

          <FitStage w={W} h={H} max={1.15} className="mt-4" aria-label="Animation: messy spreadsheet fragments transform into one clean student table." role="img">
            <div className="relative h-full w-full" aria-hidden="true">
              {/* final table grid lines fade in */}
              <div className="absolute inset-x-[30px] top-[30px] h-[290px] rounded-xl border border-lp-ink/10 transition-opacity duration-500" style={{ opacity: p > 0.6 ? 1 : 0 }} />

              {HEADERS.map((hd, c) => (
                <div
                  key={hd.clean}
                  className="absolute left-0 top-0 flex h-9 items-center rounded-lg px-3 font-mono text-[13px] font-semibold"
                  style={{
                    ...place(hd.from, COL_X[c], 40, p * 1.6 - c * 0.06),
                    width: COL_W[c],
                    background: clean ? "#111318" : "#fffdf8",
                    color: clean ? "#fff" : "#111318",
                    border: clean ? "1px solid #111318" : "1px dashed rgba(17,19,24,0.3)",
                    transition: "background .4s, color .4s",
                    boxShadow: clean ? "none" : "0 10px 22px -14px rgba(17,19,24,0.45)",
                  }}
                >
                  {clean ? hd.clean : hd.messy}
                </div>
              ))}

              {ROWS.map((row, r) => {
                const local = p * 1.5 - 0.15 - r * 0.08;
                const gone = row.dup && p > 0.82;
                return (
                  <div
                    key={r}
                    className="absolute left-0 top-0"
                    style={{ ...place(row.from, 0, 96 + r * 58, local), width: W, opacity: gone ? 0 : 1, transition: "opacity .5s" }}
                  >
                    {row.cells.map(([messy, cleanV, state], c) => {
                      const showClean = clean && local > 0.7;
                      const tone = !showClean ? "text-lp-ink2" : state === "heal" ? "text-lp-green" : state === "bad" ? "text-lp-red" : "text-lp-ink";
                      return (
                        <span
                          key={c}
                          className={`absolute top-0 flex h-10 items-center truncate rounded-lg px-3 font-mono text-[12.5px] transition-colors duration-500 ${tone} ${
                            !showClean ? "bg-lp-card shadow-[0_8px_18px_-12px_rgba(17,19,24,0.45)] ring-1 ring-lp-ink/10" : state === "bad" ? "bg-lp-redSoft" : state === "heal" ? "bg-lp-greenSoft/70" : ""
                          }`}
                          style={{ left: COL_X[c] + (showClean ? 0 : (c % 2 ? 14 : -10)), width: COL_W[c] - 8, transition: "left .6s var(--ease)" }}
                        >
                          {showClean ? cleanV : messy}
                        </span>
                      );
                    })}
                    {row.dup && clean && (
                      <span className="absolute -top-3 rounded-full bg-lp-amber px-2 py-0.5 font-mono text-[10px] font-semibold text-white" style={{ left: COL_X[4] + 120 }}>
                        duplicate
                      </span>
                    )}
                  </div>
                );
              })}

              <div className="absolute bottom-2 left-[40px] right-[40px] flex justify-between font-mono text-[12px] transition-opacity duration-500" style={{ opacity: p > 0.9 ? 1 : 0 }}>
                <span className="text-lp-green">✓ 8 values normalised</span>
                <span className="text-lp-red">1 invalid email flagged</span>
                <span className="text-lp-amber">1 duplicate removed</span>
              </div>
            </div>
          </FitStage>
        </div>
      </div>
    </div>
  );
}
