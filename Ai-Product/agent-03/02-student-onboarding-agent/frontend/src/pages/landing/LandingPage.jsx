import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowDown, ArrowRight, Check, FlaskConical, Lock, Menu, X } from "lucide-react";

import DemoSimulator from "./DemoSimulator";
import LoginCard from "./LoginCard";
import { useReveal } from "./hooks";
import "./landing.css";

/** The existing agent workspace (admin-only; the app sends signed-out visitors to /login, which is this page’s sign-in). */
const WORKSPACE = "/admin/student-import";

const TITLE = "Student Onboarding Agent — Student onboarding, reimagined by AI";
const DESCRIPTION =
  "An AI agent that understands student spreadsheets, maps columns to LMS fields, heals and validates data, prevents duplicates and prepares fingerprinted execution plans that administrators approve. Try the interactive demo — no sign-in.";

const NAV = [
  ["Product", "#product"],
  ["How It Works", "#how"],
  ["Features", "#features"],
  ["Security", "#security"],
  ["Demo", "#demo"],
];

const MARQUEE = [
  ["Std", "className"],
  ["Child Full Name", "fullName"],
  ["D.O.B", "dob"],
  ["Mobile no.", "phone"],
  ["Blood Type", "bloodGroup"],
  ["Div", "section"],
  ["E-mail ID", "email"],
  ["Father’s Name", "parentName"],
  ["DOA", "admissionDate"],
  ["House", "custom field"],
];

function useSeo() {
  useEffect(() => {
    const prevTitle = document.title;
    const meta = document.querySelector('meta[name="description"]');
    const prevDesc = meta?.getAttribute("content");
    document.title = TITLE;
    meta?.setAttribute("content", DESCRIPTION);
    const og = [
      ["og:title", TITLE],
      ["og:description", DESCRIPTION],
      ["og:type", "website"],
    ].map(([k, v]) => {
      const el = document.createElement("meta");
      el.setAttribute("property", k);
      el.setAttribute("content", v);
      document.head.appendChild(el);
      return el;
    });
    return () => {
      document.title = prevTitle;
      if (meta && prevDesc != null) meta.setAttribute("content", prevDesc);
      og.forEach((el) => el.remove());
    };
  }, []);
}

function Logo({ light = false }) {
  return (
    <span className={`flex items-center gap-2.5 ${light ? "text-white" : "text-lp-ink"}`}>
      <span className="relative grid size-8 place-items-center rounded-full bg-lp-ink ring-1 ring-white/10">
        <span className="size-3 rounded-full bg-lp-cobalt shadow-[0_0_10px_rgba(47,91,255,0.9)]" />
      </span>
      <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight">
        Onboarding<span className="font-display text-[19px] italic font-normal"> Agent</span>
      </span>
    </span>
  );
}

function SheetSearchLensCard() {
  const cols = [
    ["Child Full Name", "text"],
    ["DOB", "date"],
    ["Std", "grade"],
    ["Parent Mobile", "phone"],
  ];
  return (
    <a
      href="#demo"
      className="group relative mt-5 block w-full max-w-[540px] overflow-hidden rounded-[22px] border border-lp-ink/12 bg-[#fffdf8] p-5 shadow-[0_16px_36px_-12px_rgba(17,19,24,0.16)] transition-all duration-300 hover:border-lp-cobalt/40 hover:shadow-[0_22px_44px_-14px_rgba(47,91,255,0.24)]"
      aria-label="Explore the interactive demo"
    >
      <svg
        viewBox="0 0 450 205"
        className="h-auto w-full"
        role="img"
        aria-label="A lens scanning spreadsheet columns and labelling their data types"
      >
        {cols.map(([h, t], k) => (
          <g key={h}>
            <rect x={14 + k * 106} y="12" width="100" height="32" rx="7" fill="#ebe6da" />
            <text x={22 + k * 106} y="32" fontFamily="JetBrains Mono, ui-monospace, monospace" fontSize="9.8" fontWeight="600" fill="#111318">{h}</text>
            <g className="lp-pop" style={{ animationDelay: `${0.2 + k * 0.25}s` }}>
              <rect x={14 + k * 106} y="50" width={t.length * 7.5 + 16} height="19" rx="9.5" fill="#111318" />
              <text x={22 + k * 106} y="63" fontFamily="JetBrains Mono, ui-monospace, monospace" fontSize="9.2" fill="#fff">{t}</text>
            </g>
            {[0, 1, 2, 3].map((r) => (
              <rect key={r} x={20 + k * 106} y={82 + r * 25} width={42 + ((r * 3 + k * 5) % 4) * 11} height="7.5" rx="3.75" fill="#111318" opacity="0.1" />
            ))}
          </g>
        ))}
        {/* lens */}
        <g className="lp-float">
          <circle cx="305" cy="120" r="54" fill="#2f5bff" fillOpacity="0.09" stroke="#111318" strokeWidth="5.5" />
          <circle cx="305" cy="120" r="54" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" />
          <path d="M344 159 L388 203" stroke="#111318" strokeWidth="12" strokeLinecap="round" />
          <text x="305" y="115" textAnchor="middle" fontFamily="JetBrains Mono, ui-monospace, monospace" fontSize="10.5" fill="#2f5bff">masked</text>
          <text x="305" y="133" textAnchor="middle" fontFamily="JetBrains Mono, ui-monospace, monospace" fontSize="11.5" fontWeight="700" fill="#111318">98•••••210</text>
        </g>
      </svg>
    </a>
  );
}

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow] duration-300 ${scrolled ? "bg-lp-paper/85 shadow-[0_1px_0_rgba(17,19,24,0.08)] backdrop-blur-xl" : ""}`}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center px-4 sm:px-8" aria-label="Main">
        <a href="#top" aria-label="Onboarding Agent — back to top">
          <Logo />
        </a>
      </nav>
    </header>
  );
}

function Head({ kicker, title, lead, dark = false, center = false, id }) {
  return (
    <header className={`max-w-3xl ${center ? "mx-auto text-center" : ""}`}>
      <p data-reveal className={`font-mono text-[12px] uppercase tracking-[0.2em] ${dark ? "text-[#9db2ff]" : "text-lp-cobalt"}`}>{kicker}</p>
      <h2 id={id} data-reveal="1" className={`mt-4 font-display text-[clamp(2.5rem,5.4vw,4.6rem)] leading-[0.98] ${dark ? "text-white" : "text-lp-ink"}`}>
        {title}
      </h2>
      {lead && (
        <p data-reveal="2" className={`mt-5 max-w-2xl text-[1.08rem] leading-relaxed ${center ? "mx-auto" : ""} ${dark ? "text-white/60" : "text-lp-muted"}`}>
          {lead}
        </p>
      )}
    </header>
  );
}

export default function LandingPage() {
  const ref = useRef(null);
  const { pathname } = useLocation();
  const isEmbedded = typeof window !== "undefined" && window.self !== window.top;
  useReveal(ref);
  useSeo();

  // /login is where the app sends signed-out visitors — take them straight to sign-in
  useEffect(() => {
    if (pathname !== "/login") return undefined;
    const t = setTimeout(() => document.getElementById("live")?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <div ref={ref} className="lp" id="top">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      {!isEmbedded && <Nav />}

      <main id="main">
        {/* ── Hero ── */}
        <section className={`relative overflow-hidden ${isEmbedded ? "pt-8 sm:pt-12" : "pt-20 sm:pt-24"}`} aria-labelledby="hero-title">
          <div className="lp-dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(70%_60%_at_50%_35%,black,transparent)]" aria-hidden="true" />
          <div className="relative mx-auto max-w-[1120px] px-5 sm:px-8">
            <div className="grid items-center gap-8 pb-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-8">
              <div className="text-left">
                <h1 id="hero-title" data-reveal="1" className="font-display text-[clamp(2.8rem,5.2vw,5.2rem)] leading-[0.93] text-lp-ink">
                  Student Onboarding.
                  <br />
                  <span className="italic text-lp-cobalt">Reimagined</span> by AI.
                </h1>
                <p data-reveal="2" className="mt-4 max-w-xl text-[1.08rem] leading-relaxed text-lp-muted">
                  Meet an intelligent AI agent that understands student data, maps information, resolves inconsistencies and prepares secure onboarding workflows — while keeping administrators in control.
                </p>
                <div data-reveal="3">
                  <SheetSearchLensCard />
                </div>
              </div>

              <div data-reveal="2" className="w-full max-w-md mx-auto lg:mx-0 lg:justify-self-end">
                <LoginCard />
              </div>
            </div>
          </div>

          {/* mapping marquee */}
          <div className="relative mt-2 overflow-hidden border-y border-lp-ink/10 bg-lp-card/60 py-3.5" aria-label="Examples of spreadsheet headers the agent maps to LMS fields">
            <div className="lp-marquee flex w-max gap-10 whitespace-nowrap font-mono text-[13px]">
              {[...MARQUEE, ...MARQUEE].map(([a, b], i) => (
                <span key={i} className="flex items-center gap-2.5" aria-hidden={i >= MARQUEE.length || undefined}>
                  <span className="text-lp-muted">{a}</span>
                  <ArrowRight size={13} className="text-lp-faint" aria-hidden="true" />
                  <span className={b === "custom field" ? "text-lp-amber" : "font-semibold text-lp-cobalt"}>{b}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ── Interactive demo (Moved to 2nd Section) ── */}
        <section id="demo" className="relative bg-lp-paper2/60 py-16 sm:py-20" aria-labelledby="demo-title">
          <div className="lp-dots pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(180deg,black,transparent_50%)]" aria-hidden="true" />
          <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <Head
                id="demo-title"
                kicker="Interactive demo · no sign-in"
                title={
                  <>
                    Run the agent <span className="italic text-lp-cobalt">yourself.</span>
                  </>
                }
                lead="Nine stages, from upload to onboarding report, with a fictional admissions file. Step through at your own pace — and make the approval decision yourself."
              />
            </div>
            <div data-reveal="2" className="mt-8">
              <DemoSimulator />
            </div>
          </div>
        </section>




      </main>
    </div>
  );
}
