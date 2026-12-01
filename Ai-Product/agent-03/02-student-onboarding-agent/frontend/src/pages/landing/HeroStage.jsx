import { useEffect, useRef, useState } from "react";
import { Check, Lock } from "lucide-react";
import { useCycle, useInView, useReducedMotion } from "./hooks";

/*
 * Hero composition, drawn at a fixed 1100×620 design size and scaled to fit.
 * Layers move with the cursor at different depths; a canvas streams particles
 * from the spreadsheet through the agent core to the student cards.
 * All names are fictional sample data.
 */

const W = 1100;
const H = 620;
const CORE = { x: 550, y: 300 };
const SHEET_ROWS = [
  ["Aarav Sharma", "7", "12/04/2013", "98765 43210"],
  ["Riya Iyer", "7", "21-09-2013", "+91 91234-56789"],
  ["Kabir Mehta", "8", "03/01/2012", "99887 76655"],
  ["ananya gupta", "8", "15/07/12", "9012345678"],
  ["Vihaan Reddy", "7", "28/02/2013", "9123456780"],
];
const ROW_Y = (i) => 196 + i * 30; // stage y of each sheet row
const CARDS = [
  { initials: "AS", name: "Aarav Sharma", cls: "7-A", dob: "2013-04-12", blood: "B+" },
  { initials: "RI", name: "Riya Iyer", cls: "7-B", dob: "2013-09-21", blood: "O+" },
  { initials: "KM", name: "Kabir Mehta", cls: "8-A", dob: "2012-01-03", blood: "A−" },
];
const CARD_Y = (i) => 66 + i * 112;
const TOOLS = ["suggest_mappings()", "heal_records()", "validate_records()"];

// bezier helpers for the particle paths
const bez = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
};
const pathIn = (i) => ({ x: [338, 430, 440, CORE.x - 80], y: [ROW_Y(i), ROW_Y(i), CORE.y + (i - 1) * 16, CORE.y + (i - 1) * 16] });
const pathOut = (i) => ({ x: [CORE.x + 80, 670, 690, 770], y: [CORE.y + (i - 1) * 16, CORE.y + (i - 1) * 16, CARD_Y(i) + 48, CARD_Y(i) + 48] });
const svgPath = (p) => `M ${p.x[0]} ${p.y[0]} C ${p.x[1]} ${p.y[1]}, ${p.x[2]} ${p.y[2]}, ${p.x[3]} ${p.y[3]}`;

function useParticles(canvasRef, active) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return undefined;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const parts = Array.from({ length: 46 }, (_, k) => ({ lane: k % 3, t: Math.random() * 2, speed: 0.0035 + Math.random() * 0.004, r: 1.2 + Math.random() * 1.6 }));
    const ambient = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, vy: -0.08 - Math.random() * 0.15, r: 0.6 + Math.random() * 1.1, a: 0.08 + Math.random() * 0.18 }));
    let raf = 0;
    const frame = () => {
      ctx.clearRect(0, 0, W, H);
      ambient.forEach((a) => {
        a.y += a.vy;
        if (a.y < -4) { a.y = H + 4; a.x = Math.random() * W; }
        ctx.fillStyle = `rgba(17,19,24,${a.a})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      });
      parts.forEach((p) => {
        p.t += p.speed;
        if (p.t >= 2) p.t = 0;
        const seg = p.t < 1 ? pathIn(p.lane) : pathOut(p.lane);
        const t = p.t < 1 ? p.t : p.t - 1;
        const x = bez(seg.x[0], seg.x[1], seg.x[2], seg.x[3], t);
        const y = bez(seg.y[0], seg.y[1], seg.y[2], seg.y[3], t);
        const fade = Math.sin(t * Math.PI);
        ctx.fillStyle = p.t < 1 ? `rgba(47,91,255,${0.25 + 0.6 * fade})` : `rgba(31,143,95,${0.25 + 0.6 * fade})`;
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [canvasRef, active]);
}

export default function HeroStage() {
  const wrap = useRef(null);
  const stage = useRef(null);
  const canvas = useRef(null);
  const [scale, setScale] = useState(1);
  const reduced = useReducedMotion();
  const inView = useInView(wrap);
  const step = useCycle(3, 2800, inView && !reduced);
  useParticles(canvas, inView && !reduced);

  // fit the fixed-size stage to the container
  useEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1.15, e.contentRect.width / W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // cursor parallax: write --mx/--my (−1…1) on the stage
  useEffect(() => {
    const el = wrap.current;
    if (!el || reduced) return undefined;
    let raf = 0;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      stage.current?.style.setProperty("--mx", cx.toFixed(3));
      stage.current?.style.setProperty("--my", cy.toFixed(3));
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const onLeave = () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduced]);

  const depth = (d) => ({ transform: `translate3d(calc(var(--mx, 0) * ${d * 14}px), calc(var(--my, 0) * ${d * 10}px), 0)` });

  return (
    <div ref={wrap} className="relative w-full" style={{ height: H * scale }}>
      <div
        ref={stage}
        role="img"
        aria-label="Illustration: messy spreadsheets stream through the AI onboarding agent, which maps Std to className, normalises dates and phone numbers, and produces validated student profiles and LMS records awaiting administrator approval."
        className="absolute left-1/2 top-0 origin-top"
        style={{ width: W, height: H, transform: `translateX(-50%) scale(${scale})`, perspective: "1400px" }}
      >
        <div className="relative h-full w-full" style={{ transformStyle: "preserve-3d", transform: "rotateY(calc(var(--mx, 0) * 3deg)) rotateX(calc(var(--my, 0) * -2.5deg))" }} aria-hidden="true">
          {/* depth 0: rings */}
          <div className="absolute inset-0" style={depth(0.3)}>
            {[300, 230, 160].map((s, i) => (
              <div key={s} className="absolute rounded-full border border-lp-ink/[0.07]" style={{ width: s * 2, height: s * 2, left: CORE.x - s, top: CORE.y - s, borderStyle: i === 1 ? "dashed" : "solid" }} />
            ))}
          </div>

          {/* connectors */}
          <svg className="absolute inset-0" width={W} height={H} style={depth(0.6)}>
            {[0, 1, 2].map((i) => (
              <g key={i}>
                <path d={svgPath(pathIn(i))} fill="none" stroke={i === step ? "#2f5bff" : "rgba(17,19,24,0.14)"} strokeWidth={i === step ? 1.8 : 1.2} style={{ transition: "stroke .5s" }} />
                <path d={svgPath(pathOut(i))} fill="none" stroke={i === step ? "#1f8f5f" : "rgba(17,19,24,0.14)"} strokeWidth={i === step ? 1.8 : 1.2} className={reduced ? undefined : "lp-dash"} style={{ transition: "stroke .5s" }} />
              </g>
            ))}
          </svg>

          {/* particles */}
          <canvas ref={canvas} className="pointer-events-none absolute inset-0" style={{ width: W, height: H, ...depth(0.6) }} />

          {/* depth 1: spreadsheets */}
          <div className="absolute inset-0" style={depth(1)}>
            <div className={`absolute ${reduced ? "" : "lp-float"}`} style={{ left: 150, top: 36, width: 200, animationDelay: "-3s" }}>
              <div className="lp-sheet rotate-[4deg] p-3">
                <p className="font-mono text-[10px] text-lp-green">transport_details.xlsx</p>
                <div className="mt-2 space-y-1.5">
                  <span className="block h-1.5 w-28 rounded bg-lp-ink/10" />
                  <span className="block h-1.5 w-20 rounded bg-lp-ink/[0.07]" />
                </div>
              </div>
            </div>
            <div className={`absolute ${reduced ? "" : "lp-float"}`} style={{ left: 28, top: 128, width: 310 }}>
              <div className="lp-sheet overflow-hidden">
                <div className="flex items-center justify-between border-b border-lp-ink/[0.07] bg-lp-greenSoft/70 px-3.5 py-2">
                  <span className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-lp-green">
                    <span className="size-2 rounded-sm bg-lp-green" /> admissions_2026.xlsx
                  </span>
                  <span className="font-mono text-[9.5px] text-lp-faint">412 rows</span>
                </div>
                <div className="grid grid-cols-[1.4fr_0.45fr_1fr_1.15fr] bg-lp-paper/70 px-2 font-mono text-[9.5px] font-semibold text-lp-ink">
                  {["Child Full Name", "Std", "DOB", "Parent Mobile"].map((h) => (
                    <span key={h} className="truncate px-1.5 py-1.5">{h}</span>
                  ))}
                </div>
                {SHEET_ROWS.map((r, i) => (
                  <div
                    key={r[0]}
                    className={`grid h-[30px] grid-cols-[1.4fr_0.45fr_1fr_1.15fr] items-center border-t border-lp-ink/[0.05] px-2 font-mono text-[9.5px] transition-colors duration-500 ${
                      i === step ? "bg-lp-cobaltSoft text-lp-ink" : i === 3 ? "text-lp-red" : "text-lp-ink2"
                    }`}
                  >
                    {r.map((v, ci) => (
                      <span key={ci} className="truncate px-1.5">{v}</span>
                    ))}
                  </div>
                ))}
                <div className="flex justify-end border-t border-lp-ink/[0.05] px-3 py-1.5">
                  <span className="rounded-full bg-lp-redSoft px-2 py-0.5 font-mono text-[9px] text-lp-red">3 values need fixing</span>
                </div>
              </div>
            </div>
            <div className={`absolute ${reduced ? "" : "lp-float"}`} style={{ left: 70, top: 440, width: 250, animationDelay: "-1.5s" }}>
              <div className="lp-sheet -rotate-[3deg] p-3">
                <p className="font-mono text-[10px] text-lp-green">class7_list.csv</p>
                {[0, 1, 2].map((r) => (
                  <div key={r} className="mt-2 flex gap-2">
                    <span className="h-1.5 rounded bg-lp-ink/10" style={{ width: 70 + r * 12 }} />
                    <span className="h-1.5 w-8 rounded bg-lp-ink/[0.07]" />
                    <span className="h-1.5 w-14 rounded bg-lp-ink/[0.07]" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* depth 0.7: the agent core */}
          <div className="absolute" style={{ left: CORE.x - 110, top: CORE.y - 110, width: 220, height: 220, ...depth(0.7) }}>
            <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_45%,rgba(47,91,255,0.22),transparent_65%)]" />
            <svg viewBox="0 0 220 220" className={`absolute inset-0 ${reduced ? "" : "lp-spin"}`}>
              {Array.from({ length: 60 }, (_, k) => {
                const a = (k / 60) * Math.PI * 2;
                const r1 = k % 5 === 0 ? 96 : 100;
                return <line key={k} x1={110 + r1 * Math.cos(a)} y1={110 + r1 * Math.sin(a)} x2={110 + 104 * Math.cos(a)} y2={110 + 104 * Math.sin(a)} stroke="#111318" strokeOpacity={k % 5 === 0 ? 0.45 : 0.18} strokeWidth="1.2" />;
              })}
            </svg>
            <svg viewBox="0 0 220 220" className={`absolute inset-0 ${reduced ? "" : "lp-spin-rev"}`}>
              <circle cx="110" cy="110" r="84" fill="none" stroke="#2f5bff" strokeOpacity="0.5" strokeWidth="1.5" strokeDasharray="60 200" />
              <circle cx="110" cy="26" r="4" fill="#2f5bff" />
              <circle cx="194" cy="110" r="3" fill="#c8902e" />
            </svg>
            <div className="absolute inset-[40px] rounded-full bg-[radial-gradient(circle_at_35%_30%,#3a3f4d,#111318_62%)] shadow-[0_24px_50px_-16px_rgba(17,19,24,0.7),inset_0_1px_0_rgba(255,255,255,0.15)]">
              <div className="absolute inset-[30px] rounded-full border border-white/10" />
              <div className="absolute inset-[52px] rounded-full bg-lp-cobalt shadow-[0_0_30px_rgba(47,91,255,0.8)]">
                {!reduced && <span className="lp-ping absolute inset-0 rounded-full bg-lp-cobalt" />}
              </div>
            </div>
          </div>
          <div className="absolute" style={{ left: CORE.x - 96, top: CORE.y + 122, width: 192, ...depth(0.7) }}>
            <div className="rounded-2xl bg-lp-ink px-4 py-2.5 text-center shadow-[0_16px_30px_-16px_rgba(17,19,24,0.8)]">
              <p className="text-[12px] font-semibold text-white">Onboarding Agent</p>
              <p key={step} className="lp-in font-mono text-[10px] text-[#9db2ff]">{TOOLS[step]}</p>
            </div>
          </div>

          {/* depth 1.2: output cards */}
          <div className="absolute inset-0" style={depth(1.2)}>
            {CARDS.map((c, i) => {
              const on = i === step;
              return (
                <div
                  key={c.name}
                  className={`lp-sheet absolute flex flex-col justify-between p-3.5 transition-all duration-700 [transition-timing-function:var(--ease)] ${on ? "!border-lp-green/50 shadow-[0_24px_44px_-20px_rgba(31,143,95,0.55)]" : ""}`}
                  style={{ left: on ? 762 : 774, top: CARD_Y(i), width: 300, height: 96 }}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-8 place-items-center rounded-full bg-lp-ink text-[10.5px] font-semibold text-white">{c.initials}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-lp-ink">{c.name}</span>
                      <span className="block font-mono text-[9.5px] text-lp-faint">student · ready to enrol</span>
                    </span>
                    <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] ${on ? "bg-lp-green text-white" : "bg-lp-greenSoft text-lp-green"}`}>
                      <Check size={10} strokeWidth={3} /> valid
                    </span>
                  </div>
                  <div className="flex gap-1.5 font-mono text-[9.5px]">
                    {[["class", c.cls], ["dob", c.dob], ["blood", c.blood]].map(([k, v]) => (
                      <span key={k} className="shrink-0 whitespace-nowrap rounded-md bg-lp-paper px-1.5 py-1">
                        <span className="text-lp-faint">{k} </span>
                        <span className="text-lp-ink">{v}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className="lp-sheet absolute p-3.5" style={{ left: 774, top: 410, width: 300 }}>
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-semibold text-lp-ink">LMS · student records</p>
                <span className="size-2 rounded-full bg-lp-green lp-pulse" />
              </div>
              <div className="mt-2 grid grid-cols-[1.4fr_0.6fr_0.7fr] font-mono text-[9px] text-lp-faint">
                <span>fullName</span><span>className</span><span>status</span>
              </div>
              {CARDS.map((c, i) => (
                <div key={c.name} className={`mt-1.5 grid grid-cols-[1.4fr_0.6fr_0.7fr] font-mono text-[10px] transition-opacity duration-500 ${i <= step ? "opacity-100" : "opacity-25"}`}>
                  <span className={i === step ? "text-lp-green" : "text-lp-ink2"}>{i <= step ? c.name : "·········"}</span>
                  <span className="text-lp-ink2">{i <= step ? c.cls : "···"}</span>
                  <span className="text-lp-green">{i <= step ? "ready" : ""}</span>
                </div>
              ))}
            </div>
          </div>

          {/* depth 1.6: floating chips */}
          <div className="absolute inset-0" style={depth(1.6)}>
            <div className={`absolute ${reduced ? "" : "lp-float"}`} style={{ left: 430, top: 92, animationDelay: "-2s" }}>
              <span className="lp-sheet flex items-center gap-2 !rounded-full px-3.5 py-2 font-mono text-[11px]">
                <span className="text-lp-muted">Std</span>
                <span className="text-lp-faint">→</span>
                <span className="font-semibold text-lp-cobalt">className</span>
              </span>
            </div>
            <div className={`absolute ${reduced ? "" : "lp-float"}`} style={{ left: 392, top: 482, animationDelay: "-4s" }}>
              <span className="lp-sheet flex items-center gap-2 !rounded-full px-3.5 py-2 font-mono text-[11px]">
                <span className="text-lp-red line-through">12/04/2013</span>
                <span className="text-lp-faint">→</span>
                <span className="font-semibold text-lp-green">2013-04-12</span>
              </span>
            </div>
            <div className="absolute" style={{ left: 444, top: 548 }}>
              <span className="flex items-center gap-2.5 rounded-2xl bg-lp-amberSoft px-4 py-2.5 shadow-[0_14px_30px_-18px_rgba(200,144,46,0.8)] ring-1 ring-lp-amber/40">
                <Lock size={14} className="text-lp-amber" />
                <span>
                  <span className="block text-[11.5px] font-semibold text-lp-ink">Plan ready · awaiting approval</span>
                  <span className="block font-mono text-[9.5px] text-lp-muted">sha256 3f9a5e07…a2b7c21e</span>
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
