import { NavLink, Outlet, useParams } from "react-router-dom";
import { Badge } from "../components/Badges.jsx";
import { ErrorState, LoadingState } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { ProjectContext } from "../project/ProjectContext.jsx";
import { projectService } from "../services/projectService.js";

const tabs = [
  ["overview", "Overview"], ["tasks", "Tasks"], ["milestones", "Milestones"],
  ["members", "Members"], ["workload", "Workload"], ["allocations", "Allocations"], ["activity", "Activity"],
];

export default function ProjectLayout() {
  const { workspaceId, projectId } = useParams();
  const resource = useApiResource(() => projectService.get(workspaceId, projectId), [workspaceId, projectId]);
  if (resource.loading) return <LoadingState label="Loading project…" />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;
  const value = { project: resource.data, refreshProject: resource.reload };

  return (
    <ProjectContext.Provider value={value}>
      <div className="space-y-6">
        <div className="surface p-5">
          <div className="flex flex-wrap items-center gap-3"><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">Project</p><Badge value={resource.data.status} /></div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-950">{resource.data.name}</h1>
          {resource.data.description && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">{resource.data.description}</p>}
          <nav className="subtle-scrollbar mt-5 flex gap-1 overflow-x-auto border-t border-slate-100 pt-4">
            {tabs.map(([path, label]) => <NavLink key={path} to={`/workspaces/${workspaceId}/projects/${projectId}/${path}`} className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label}</NavLink>)}
          </nav>
        </div>
        <Outlet context={value} />
      </div>
    </ProjectContext.Provider>
  );
}
