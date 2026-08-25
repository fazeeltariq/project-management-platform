import { Link, useParams } from "react-router-dom";
import { ActivityFeed } from "../components/ActivityFeed.jsx";
import { HealthBadge } from "../components/Badges.jsx";
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, SectionHeader, StatCard } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { activityService } from "../services/activityService.js";
import { operationsService } from "../services/operationsService.js";
import { projectService } from "../services/projectService.js";
import { useWorkspace } from "../workspace/WorkspaceContext.jsx";
import { isLeader } from "../utils/permissions.js";

export default function WorkspaceOverviewPage() {
  const { workspaceId } = useParams();
  const { workspace, role } = useWorkspace();
  const resource = useApiResource(async () => {
    const [projects, activities, dashboardResult] = await Promise.all([
      projectService.list(workspaceId),
      activityService.workspace(workspaceId),
      isLeader(role) ? operationsService.dashboard(workspaceId, 5).catch(() => null) : Promise.resolve(null),
    ]);
    return { projects, activities, dashboard: dashboardResult };
  }, [workspaceId, role]);

  if (resource.loading) return <LoadingState label="Loading workspace overview…" />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;
  const { projects, activities, dashboard } = resource.data;

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Workspace overview" title={workspace.name} description={workspace.description || "Projects, people, and operational signals in one place."} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active projects" value={dashboard?.summary.projects.active ?? projects.filter((project) => project.status === "active").length} tone="brand" />
        <StatCard label="At-risk projects" value={dashboard?.summary.projects.atRisk ?? "—"} tone={dashboard?.summary.projects.atRisk ? "critical" : "default"} />
        <StatCard label="Blocked tasks" value={dashboard?.summary.tasks.blocked ?? "—"} tone={dashboard?.summary.tasks.blocked ? "warning" : "default"} />
        <StatCard label="Top issues" value={dashboard?.issueSummary.total ?? "Leaders only"} detail={dashboard ? `${dashboard.issueSummary.critical} critical` : "Operations data requires owner/admin"} tone={dashboard?.issueSummary.critical ? "critical" : "default"} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div>
          <SectionHeader title="Recent projects" action={<Link className="text-sm font-bold text-brand-600" to={`/workspaces/${workspaceId}/projects`}>View all</Link>} />
          {!projects.length ? <div className="mt-3"><EmptyState title="No projects yet" /></div> : <div className="mt-3 grid gap-3 sm:grid-cols-2">{projects.slice(0, 4).map((project) => {
            const health = dashboard?.projectHealth.projects.find((row) => row.projectId?.toString() === project._id.toString());
            return <Link key={project._id} to={`/workspaces/${workspaceId}/projects/${project._id}/overview`}><Card className="h-full p-4 transition hover:border-indigo-200 hover:shadow-md"><div className="flex items-center justify-between gap-2"><h3 className="font-bold text-slate-900">{project.name}</h3>{health ? <HealthBadge status={health.overallStatus} /> : null}</div><p className="mt-2 line-clamp-2 text-sm text-slate-500">{project.description || "No description"}</p></Card></Link>;
          })}</div>}
        </div>
        <div><SectionHeader title="Recent activity" /><div className="mt-3"><ActivityFeed activities={activities} compact /></div></div>
      </div>
    </div>
  );
}
