import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Loader2, Lock } from "lucide-react";
import { useAuth } from "../../auth/auth";
import { API_BASE } from "../../config/api";

/*
 * Sign-in for the LIVE agent. Same flow as the app's original login (src/Login.jsx):
 * POST /api/auth/login via useAuth(), demo accounts from /api/demo/accounts (only
 * offered when the server itself exposes them), AI status from /api/health.
 * Admins land in the onboarding workspace; imports there still require approval.
 */
export default function LoginCard() {
  const { loginUser } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(null);
  const [ai, setAi] = useState(null);

  useEffect(() => {
    fetch(`${API_BASE}/demo/accounts`).then((r) => (r.ok ? r.json() : null)).then(setDemo).catch(() => {});
    fetch(`${API_BASE}/health`).then((r) => r.json()).then((h) => setAi(h.ai)).catch(() => {});
  }, []);

  const signIn = async (e, as) => {
    e?.preventDefault();
    setBusy(true);
    setError("");
    try {
      const u = await loginUser(as?.email ?? email, as?.password ?? password);
      navigate(u.role === "admin" ? "/admin/student-import" : "/student/details");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const demoAdmin = demo?.accounts?.find((a) => a.role === "admin");
  const field = "mt-1.5 w-full rounded-xl border border-lp-ink/15 bg-white px-3.5 py-2.5 text-[14.5px] text-lp-ink outline-none transition focus:border-lp-cobalt focus:ring-4 focus:ring-lp-cobalt/15";

  return (
    <div className="lp-sheet relative !rounded-[26px] p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-lp-ink text-white">
          <Lock size={17} aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-[17px] font-semibold tracking-tight text-lp-ink">Sign in to the live agent</h3>
          <p className="text-[13px] text-lp-muted">Opens the real onboarding workspace.</p>
        </div>
      </div>

      {ai && (
        <p className={`mt-5 flex items-center gap-2 rounded-xl px-3 py-2 text-[12.5px] ${ai.configured ? "bg-lp-greenSoft text-lp-green" : "bg-lp-amberSoft text-[#8a5f14]"}`}>
          <span className={`size-1.5 shrink-0 rounded-full ${ai.configured ? "lp-pulse bg-lp-green" : "bg-lp-amber"}`} aria-hidden="true" />
          {ai.configured ? "Enterprise AI Column Mapping Engine Online" : `AI column mapping off (${ai.reason}). Exact-header and manual mapping still work.`}
        </p>
      )}

      <form onSubmit={signIn} className="mt-5 space-y-3.5">
        <label className="block text-[13px] font-medium text-lp-ink2">
          Email
          <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" placeholder="admin@school.edu" />
        </label>
        <label className="block text-[13px] font-medium text-lp-ink2">
          Password
          <input className={field} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        {error && (
          <p className="text-[13px] text-lp-red" role="alert">
            {error}
          </p>
        )}
        <button disabled={busy} className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-lp-ink text-[15px] font-semibold text-white transition-colors hover:bg-lp-cobalt disabled:opacity-60">
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
          {busy ? "Signing in…" : "Try Live Agent"}
          {!busy && <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />}
        </button>
      </form>

      {demoAdmin && (
        <div className="mt-5 border-t border-lp-ink/10 pt-4">
          <p className="text-[12.5px] text-lp-muted">
            This server offers a demo account (password <code className="rounded bg-lp-ink/[0.06] px-1.5 py-0.5 font-mono text-lp-ink2">{demo.password}</code>):
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={(e) => signIn(e, { email: demoAdmin.email, password: demo.password })}
            className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-lp-ink/20 px-3 py-1.5 text-[13px] font-semibold text-lp-ink transition-colors hover:border-lp-ink hover:bg-lp-ink hover:text-white disabled:opacity-60"
          >
            {demoAdmin.role}: {demoAdmin.name}
          </button>
        </div>
      )}
    </div>
  );
}
