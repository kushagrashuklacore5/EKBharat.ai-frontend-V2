import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileSpreadsheet as Sparkles } from "lucide-react";
import { useAuth } from "./auth/auth";
import { API_BASE } from "./config/api";

export default function Login() {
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

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-gray-200 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2 text-[#1e1b4b] text-xl font-semibold"><Sparkles className="w-6 h-6 text-[#B99652]" /> Student Onboarding Agent</div>
        {ai && (
          <p className={`text-xs px-3 py-2 border ${ai.configured ? "bg-green-50 border-green-200 text-green-800" : "bg-amber-50 border-amber-200 text-amber-800"}`}>
            {ai.configured ? "Enterprise AI Column Mapping Engine Online" : `AI column mapping off (${ai.reason}) Exact-header and manual mapping still work.`}
          </p>
        )}
        <form onSubmit={signIn} className="space-y-3">
          <label className="block text-sm">Email
            <input className="mt-1 w-full border border-gray-300 px-3 py-2" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
          </label>
          <label className="block text-sm">Password
            <input className="mt-1 w-full border border-gray-300 px-3 py-2" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
          </label>
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
          <button disabled={busy} className="w-full bg-[#1e1b4b] hover:bg-[#B99652] text-white py-2 font-semibold disabled:opacity-60">{busy ? "Signing in..." : "Sign in"}</button>
        </form>
        {demo && (
          <div className="border-t pt-4 space-y-2">
            <p className="text-xs text-gray-500">Demo accounts (password <code>{demo.password}</code>):</p>
            <div className="flex flex-wrap gap-2">
              {demo.accounts.map((u) => (
                <button key={u.email} type="button" onClick={(e) => signIn(e, { email: u.email, password: demo.password })} className="text-xs border border-[#1e1b4b] text-[#1e1b4b] px-2 py-1 hover:bg-[#1e1b4b] hover:text-white">{u.role}: {u.name}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
