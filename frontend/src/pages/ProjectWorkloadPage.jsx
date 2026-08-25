import { useParams } from "react-router-dom";
import { Badge } from "../components/Badges.jsx";
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar, StatCard } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { projectService } from "../services/projectService.js";
import { hours, initials, percent } from "../utils/formatters.js";

export default function ProjectWorkloadPage() {
  const { workspaceId, projectId } = useParams();
  const resource = useApiResource(() => projectService.workload(workspaceId, projectId), [workspaceId, projectId]);
  if (resource.loading) return <LoadingState />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;
  const rows = resource.data;
  const assignedHours = rows.reduce((sum, row) => sum + row.assignedEstimatedHours, 0);
  return <div className="space-y-7"><PageHeader eyebrow="Project capacity" title="Workload" description="Active assigned tasks are calculated against each member’s workspace weekly capacity. Blocked active tasks still count." /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="Project members" value={rows.length} /><StatCard label="Assigned estimated hours" value={hours(assignedHours)} tone="brand" /><StatCard label="Unestimated tasks" value={rows.reduce((sum, row) => sum + row.unestimatedTaskCount, 0)} tone={rows.some((row) => row.hasUnestimatedWork) ? "warning" : "healthy"} /></div>{!rows.length ? <EmptyState title="No project members" /> : <div className="space-y-3">{rows.map((row) => { const tone = row.capacityStatus !== "configured" || row.utilizationPercentage > 125 ? "critical" : row.utilizationPercentage > 100 ? "warning" : "healthy"; return <Card key={row.workspaceMemberId} className="p-5"><div className="grid gap-4 sm:grid-cols-[1fr_1.5fr_auto] sm:items-center"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-indigo-100 text-xs font-black text-indigo-700">{initials(row.user?.name)}</span><div><p className="font-bold">{row.user?.name}</p><p className="text-xs text-slate-500">{row.user?.email}</p></div></div><div><div className="flex justify-between text-sm"><span>{hours(row.assignedEstimatedHours)} assigned / {row.weeklyCapacityHours === null ? "capacity missing" : hours(row.weeklyCapacityHours)}</span><strong>{percent(row.utilizationPercentage)}</strong></div><div className="mt-2"><ProgressBar value={Math.min(row.utilizationPercentage || 0, 100)} tone={tone} /></div></div><div className="flex flex-wrap gap-2"><Badge value={row.capacityStatus} />{row.hasUnestimatedWork && <Badge value="warning" label={`${row.unestimatedTaskCount} unestimated`} />}</div></div></Card>; })}</div>}</div>;
}
