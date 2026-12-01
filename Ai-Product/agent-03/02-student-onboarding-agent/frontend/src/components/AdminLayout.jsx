import { NavLink, useNavigate } from "react-router-dom";
import { FileSpreadsheet, LogOut } from "lucide-react";
import { useAuth } from "../auth/auth";
import CommandShell from "../command/CommandShell";

/*
 * Standalone replacement for the LMS's AdminLayout (sidebar, header, branding).
 * Admins get the AI command-center shell; the student's own page keeps this simple frame.
 */
export default function AdminLayout({ children }) {
  const { user, logoutUser } = useAuth();
  const navigate = useNavigate();
  if (user?.role === "admin") return <CommandShell>{children}</CommandShell>;
  const links = user?.role === "student"
    ? [{ to: "/student/details", label: "My details" }]
    : [{ to: "/admin/student-import", label: "Import students" }, { to: "/admin/students", label: "Students" }];
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-[#1e1b4b] text-white">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-6">
          <div className="flex items-center gap-2 font-semibold"><FileSpreadsheet className="w-5 h-5 text-[#B99652]" /> Student Onboarding Agent</div>
          <nav className="flex gap-1 text-sm">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `px-3 py-1.5 ${isActive ? "bg-white/15" : "hover:bg-white/10"}`}>{l.label}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden sm:inline opacity-80">{user?.name} · {user?.role}</span>
            <button type="button" onClick={() => { logoutUser(); navigate("/login"); }} className="inline-flex items-center gap-1 px-2 py-1 hover:bg-white/10">
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
