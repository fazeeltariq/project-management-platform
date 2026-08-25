import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { Button } from "../components/ui.jsx";
import { initials } from "../utils/formatters.js";

export default function GlobalLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <NavLink to="/workspaces" className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-950 text-sm font-black text-white">RO</span>
            <div className="hidden sm:block">
              <p className="text-sm font-bold leading-none text-slate-950">ResOps</p>
              <p className="mt-1 text-[11px] font-medium text-slate-500">Project operations</p>
            </div>
          </NavLink>
          <nav className="flex items-center gap-1">
            <NavLink to="/workspaces" className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? "bg-slate-100 text-slate-950" : "text-slate-500 hover:text-slate-900"}`}>Workspaces</NavLink>
            <NavLink to="/invitations" className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? "bg-slate-100 text-slate-950" : "text-slate-500 hover:text-slate-900"}`}>Invitations</NavLink>
          </nav>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-indigo-100 text-xs font-black text-indigo-700">{initials(user?.name)}</span>
            <Button size="sm" variant="ghost" onClick={signOut}>Sign out</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6"><Outlet /></main>
    </div>
  );
}
