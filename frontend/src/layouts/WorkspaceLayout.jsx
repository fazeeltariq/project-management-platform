import { useMemo, useState } from "react";
import { NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { Badge } from "../components/Badges.jsx";
import { ErrorState, LoadingState } from "../components/ui.jsx";
import { workspaceService } from "../services/workspaceService.js";
import { useApiResource } from "../hooks/useApiResource.js";
import { isLeader } from "../utils/permissions.js";
import { initials } from "../utils/formatters.js";
import { WorkspaceContext } from "../workspace/WorkspaceContext.jsx";

const navigation = [
  ["overview", "Overview"],
  ["projects", "Projects"],
  ["members", "Members & workload"],
  ["resources", "Resources"],
  ["onboarding", "Onboarding"],
  ["activity", "Activity"],
];

export default function WorkspaceLayout() {
  const { workspaceId } = useParams();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const resource = useApiResource(
    () => Promise.all([
      workspaceService.get(workspaceId),
      workspaceService.members(workspaceId),
    ]).then(([workspace, members]) => ({ workspace, members })),
    [workspaceId],
  );
  const membership = resource.data?.members.find(
    (member) => (member.user?._id || member.user)?.toString() === user?._id?.toString(),
  );
  const role = membership?.role;
  const links = useMemo(() => isLeader(role)
    ? [...navigation, ["operations", "Operations"]]
    : navigation, [role]);

  if (resource.loading) return <div className="p-6"><LoadingState label="Loading workspace…" /></div>;
  if (resource.error) return <div className="p-6"><ErrorState error={resource.error} onRetry={resource.reload} /></div>;

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };
  const contextValue = {
    workspace: resource.data.workspace,
    members: resource.data.members,
    membership,
    role,
    refreshWorkspace: resource.reload,
  };

  const sidebar = (
    <>
      <div className="border-b border-slate-800 p-5">
        <button className="flex w-full items-center gap-3 text-left" onClick={() => navigate("/workspaces")}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-500 text-sm font-black text-white">RO</span>
          <div className="min-w-0">
            <p className="truncate font-bold text-white">{resource.data.workspace.name}</p>
            <div className="mt-1"><Badge value={role} /></div>
          </div>
        </button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {links.map(([path, label]) => (
          <NavLink
            key={path}
            to={`/workspaces/${workspaceId}/${path}`}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) => `block rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}
          >{label}</NavLink>
        ))}
      </nav>
      <div className="border-t border-slate-800 p-3">
        <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-white/5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-700 text-xs font-black text-white">{initials(user?.name)}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-white">{user?.name}</span><span className="block truncate text-xs text-slate-500">Sign out</span></span>
        </button>
      </div>
    </>
  );

  return (
    <WorkspaceContext.Provider value={contextValue}>
      <div className="min-h-screen bg-slate-50">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-slate-950 lg:flex">{sidebar}</aside>
        {mobileOpen && <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="Close navigation" className="absolute inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} /><aside className="relative flex h-full w-72 flex-col bg-slate-950">{sidebar}</aside></div>}
        <div className="lg:pl-64">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
            <button className="focus-ring rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold lg:hidden" onClick={() => setMobileOpen(true)}>Menu</button>
            <div className="hidden lg:block"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Workspace</p><p className="text-sm font-semibold text-slate-900">{resource.data.workspace.name}</p></div>
            <button onClick={() => navigate("/invitations")} className="focus-ring rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Invitations</button>
          </header>
          <main className="p-4 sm:p-6 lg:p-8"><Outlet context={contextValue} /></main>
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
}
