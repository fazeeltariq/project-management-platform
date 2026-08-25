import { Link, useParams } from "react-router-dom";
import { Badge } from "../components/Badges.jsx";
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { milestoneService } from "../services/milestoneService.js";
import { formatDate, percent } from "../utils/formatters.js";

export default function MilestoneDetailPage() {
  const { workspaceId, projectId, milestoneId } = useParams();
  const resource = useApiResource(() => milestoneService.get(workspaceId, projectId, milestoneId), [workspaceId, projectId, milestoneId]);
  if (resource.loading) return <LoadingState />; if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;
  const milestone = resource.data;
  return <div className="space-y-6"><Link className="text-sm font-bold text-brand-600" to={`/workspaces/${workspaceId}/projects/${projectId}/milestones`}>← Back to milestones</Link><PageHeader eyebrow="Milestone detail" title={milestone.title} description={milestone.description || "No description provided."} actions={<div className="flex gap-2"><Badge value={milestone.status} />{milestone.isOverdue && <Badge value="overdue" />}</div>} /><Card className="p-5"><div className="grid gap-5 sm:grid-cols-3"><div><p className="text-xs font-bold uppercase text-slate-400">Deadline</p><p className="mt-1 font-bold">{formatDate(milestone.dueDate)}</p></div><div><p className="text-xs font-bold uppercase text-slate-400">Owner</p><p className="mt-1 font-bold">{milestone.owner?.name || "Unassigned"}</p></div><div><p className="text-xs font-bold uppercase text-slate-400">Progress</p><p className="mt-1 font-bold">{percent(milestone.completionPercentage)}</p></div></div><div className="mt-5"><ProgressBar value={milestone.completionPercentage || 0} tone={milestone.isOverdue ? "critical" : "brand"} label={`${milestone.completedTasks} of ${milestone.totalTasks} linked tasks complete`} /></div></Card><div><h2 className="mb-3 font-bold">Linked tasks</h2>{!milestone.tasks.length ? <EmptyState title="No linked tasks" description="Link tasks from their create or edit form." /> : <div className="space-y-3">{milestone.tasks.map((task) => <Link key={task._id} to={`/workspaces/${workspaceId}/projects/${projectId}/tasks/${task._id}`}><Card className="flex items-center justify-between gap-3 p-4 transition hover:border-indigo-200"><div><p className="font-bold">{task.title}</p><div className="mt-1 flex gap-2"><Badge value={task.status} /><Badge value={task.priority} />{task.isBlocked && <Badge value="blocked" />}</div></div><span className="text-brand-600">→</span></Card></Link>)}</div>}</div></div>;
}
