import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AuthProvider, useAuth } from "./auth/auth";
import AdminLayout from "./components/AdminLayout";

// The same pages the LMS used for the Student Onboarding Agent (client/src/App.jsx in the LMS).
const StudentImport = lazy(() => import("./pages/admin/StudentImport"));
const StudentSetupPassword = lazy(() => import("./pages/StudentSetupPassword"));
const StudentsList = lazy(() => import("./pages/StudentsList"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const LandingPage = lazy(() => import("./pages/landing/LandingPage"));
const MyCustomFields = lazy(() => import("./pages/onboarding/StudentCustomFields").then((m) => ({ default: m.MyCustomFields })));

function Protected({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to="/" replace />;
  return children;
}

// Signed-out visitors to "/" or "/login" see the landing page (with sign-in built in); signed-in users go straight to their workspace.
function Home() {
  const { user } = useAuth();
  if (!user) return <LandingPage />;
  return <Navigate to={user.role === "admin" ? "/admin/student-import" : "/student/details"} replace />;
}

// Unknown routes keep their original behaviour: sign-in, or the user's workspace.
function RedirectHome() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === "admin" ? "/admin/student-import" : "/student/details"} replace />;
}

function EmbedBridge() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    if (typeof window === "undefined" || window.self === window.top) return;

    const sendHeight = () => {
      const ccMain = document.getElementById("cc-main");
      const lpEl = document.querySelector(".lp");
      const h = ccMain
        ? Math.max(Math.ceil(ccMain.scrollHeight + 48), 880)
        : lpEl
          ? Math.ceil(lpEl.scrollHeight)
          : Math.ceil(document.body.scrollHeight);
      if (h > 300) {
        window.parent.postMessage({ type: "SOA_FRAME_HEIGHT", height: h, path: pathname }, "*");
      }
    };

    sendHeight();
    const ro = new ResizeObserver(sendHeight);
    if (document.getElementById("root")) ro.observe(document.getElementById("root"));
    const timer = setInterval(sendHeight, 500);
    return () => {
      ro.disconnect();
      clearInterval(timer);
    };
  }, [pathname, user]);

  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <EmbedBridge />
        <Suspense fallback={<div className="p-8 text-gray-500">Loading...</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Home />} />
            <Route path="/setup-password" element={<StudentSetupPassword />} />
            <Route path="/admin/dashboard" element={<Protected role="admin"><Dashboard /></Protected>} />
            <Route path="/admin/student-import" element={<Protected role="admin"><StudentImport /></Protected>} />
            <Route path="/admin/students" element={<Protected role="admin"><StudentsList /></Protected>} />
            <Route path="/student/details" element={<Protected role="student"><AdminLayout><MyCustomFields /></AdminLayout></Protected>} />
            <Route path="*" element={<RedirectHome />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <ToastContainer position="top-right" autoClose={3000} />
    </AuthProvider>
  );
}
