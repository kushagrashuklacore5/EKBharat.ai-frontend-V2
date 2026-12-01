import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LayoutDashboard, LogOut, ScanLine, Users } from "lucide-react";
import { useAuth } from "../auth/auth";
import AiCore from "./AiCore";
import RobotBuddy from "./RobotBuddy";
import OnboardingAgentChat from "../components/OnboardingAgent/OnboardingAgentChat";
import "./command.css";

const LINKS = [
  { to: "/admin/dashboard", label: "Overview", Icon: LayoutDashboard },
  { to: "/admin/student-import", label: "Import students", Icon: ScanLine },
  { to: "/admin/students", label: "Students", Icon: Users },
];

/* The signed-in admin frame: porcelain canvas with soft coloured light, a midnight-navy
   sidebar (labels → icons → bottom bar as the screen narrows), and a gentle page transition. */
export default function CommandShell({ children }) {
  const { user, logoutUser } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const showShellCopilot = pathname !== "/admin/student-import";
  const initials = (user?.name || "A").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="cc">
      <a href="#cc-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#26334a] focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
      <div className="cc-sky" aria-hidden="true" />
      <nav className="cc-rail" aria-label="Main">
        <div className="brand">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[rgba(255,255,255,.06)] ring-1 ring-white/10"><AiCore mood="idle" size={34} /></span>
          <div className="min-w-0">
            <b>Onboarding Agent</b>
            <small>AI admissions workspace</small>
          </div>
        </div>
        <p className="sect">Workspace</p>
        {LINKS.map(({ to, label, Icon }) => {
          const active = pathname === to;
          return (
            <NavLink key={to} to={to} className={active ? "active" : ""} aria-label={label}>
              {active && <motion.span layoutId="cc-nav-pill" className="pill" transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }} />}
              <Icon size={19} strokeWidth={1.9} />
              <span className="lbl">{label}</span>
            </NavLink>
          );
        })}
        <span className="spacer flex-1" />
        <div className="user">
          <span className="grid h-9 w-9 shrink-0 place-items-center bg-[#6558E8] text-[12px] font-bold text-white">{initials}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-white">{user?.name}</p>
            <p className="truncate text-[11px] capitalize text-[#8f9ab6]">{user?.role} · signed in</p>
          </div>
        </div>
        <button type="button" className="navbtn" onClick={() => { logoutUser(); navigate("/login"); }} aria-label="Sign out">
          <LogOut size={18} strokeWidth={1.9} />
          <span className="lbl">Sign out</span>
        </button>
      </nav>
      <motion.main
        id="cc-main"
        key={pathname}
        className="cc-main"
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        {children}
      </motion.main>

      {showShellCopilot && (
        <AnimatePresence>
          {isChatOpen ? (
            <motion.div
              key="shell-copilot"
              role="dialog"
              aria-label="AI Copilot"
              initial={{ opacity: 0, x: 40, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.98 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="fixed bottom-4 right-4 top-4 z-50 flex w-[440px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[22px] border border-[rgba(38,51,74,.22)] bg-white shadow-[0_40px_120px_-30px_rgba(0,0,0,.9)] max-md:bottom-24"
            >
              <OnboardingAgentChat
                onClose={() => setIsChatOpen(false)}
                onImportCompleted={() => navigate("/admin/students")}
              />
            </motion.div>
          ) : (
            <motion.button
              key="shell-copilot-launch"
              type="button"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              onClick={() => setIsChatOpen(true)}
              aria-label="Open the AI Copilot"
              className="cc-bot-btn fixed bottom-4 right-7 z-50 flex flex-col items-end max-md:bottom-[84px]"
            >
              <span className="bubble mb-1 mr-2 whitespace-nowrap bg-[#26334a] px-3 py-2 text-[12.5px] font-semibold text-[#fff] shadow-[0_12px_24px_-12px_rgba(38,51,74,.7)]">
                Ask me anything! <span className="font-normal text-[#c9d0e2]">AI Copilot ready.</span>
              </span>
              <RobotBuddy size={78} />
            </motion.button>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
