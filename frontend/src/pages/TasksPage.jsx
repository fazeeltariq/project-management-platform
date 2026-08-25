import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { errorMessage, normalizeApiError } from "../api/errors.js";
import { Badge } from "../components/Badges.jsx";
import { TaskForm } from "../components/TaskForm.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, LoadingState, Modal, PageHeader, Select } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { milestoneService } from "../services/milestoneService.js";
import { taskService } from "../services/taskService.js";
import { formatDate, hours } from "../utils/formatters.js";
import { canWriteTasks, isLeader } from "../utils/permissions.js";
import { useWorkspace } from "../workspace/WorkspaceContext.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

export default function TasksPage() {
  const { workspaceId, projectId } = useParams();
  const { role } = useWorkspace();
  const { user } = useAuth();
  const resource = useApiResource(() => Promise.all([taskService.list(workspaceId, projectId), milestoneService.list(workspaceId, projectId)]).then(([tasks, milestones]) => ({ tasks, milestones })), [workspaceId, projectId]);
  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [filters, setFilters] = useState({ status: "all", priority: "all", blocked: "all" });
  const { notify } = useToast();
  const filtered = useMemo(() => (resource.data?.tasks || []).filter((task) => (filters.status === "all" || task.status === filters.status) && (filters.priority === "all" || task.priority === filters.priority) && (filters.blocked === "all" || (filters.blocked === "blocked") === Boolean(task.isBlocked))), [resource.data, filters]);

  const create = async (input) => { setBusy(true); setFormError(null); try { const result = await taskService.create(workspaceId, projectId, input); notify(result.message); setCreateOpen(false); resource.reload(); } catch (error) { setFormError(normalizeApiError(error)); } finally { setBusy(false); } };
  const status = async (task, nextStatus) => { try { const result = await taskService.updateStatus(workspaceId, projectId, task._id, nextStatus); notify(result.message); resource.reload(); } catch (error) { notify(errorMessage(error), "error"); } };
  const archive = async () => { setBusy(true); try { const result = await taskService.archive(workspaceId, projectId, archiveTarget._id); notify(result.message); setArchiveTarget(null); resource.reload(); } catch (error) { notify(errorMessage(error), "error"); } finally { setBusy(false); } };
  const canChangeStatus = (task) => role !== "member" || task.assignedTo?._id?.toString() === user?._id?.toString();

  if (resource.loading) return <LoadingState />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;
  return <div className="space-y-7"><PageHeader eyebrow="Execution" title="Tasks" description="Blocked state is derived from unfinished direct dependencies. Effort estimates feed workload and health rules." actions={canWriteTasks(role) && <Button onClick={() => { setFormError(null); setCreateOpen(true); }}>Create task</Button>} /><div className="surface grid gap-3 p-3 sm:grid-cols-3"><Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="all">All statuses</option><option value="todo">To do</option><option value="in_progress">In progress</option><option value="completed">Completed</option></Select><Select value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}><option value="all">All priorities</option><option value="urgent">Urgent</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select><Select value={filters.blocked} onChange={(e) => setFilters({ ...filters, blocked: e.target.value })}><option value="all">All dependency states</option><option value="blocked">Blocked</option><option value="unblocked">Unblocked</option></Select></div>{!filtered.length ? <EmptyState title="No tasks match these filters" /> : <div className="grid gap-3 xl:grid-cols-2">{filtered.map((task) => <Card key={task._id} className={`p-5 ${task.isBlocked ? "border-red-200" : ""}`}><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-2"><Badge value={task.status} /><Badge value={task.priority} />{task.isBlocked && <Badge value="blocked" label={`Blocked by ${task.blockedBy.length}`} />}</div><span className="text-xs text-slate-500">Due {formatDate(task.dueDate, "not set")}</span></div><Link to={`/workspaces/${workspaceId}/projects/${projectId}/tasks/${task._id}`} className="mt-4 block text-lg font-bold text-slate-950 hover:text-brand-600">{task.title}</Link><p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">{task.description || "No description."}</p><div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500"><span>{task.assignedTo?.name || "Unassigned"}</span><span>·</span><span>{task.estimatedHours === null ? "Unestimated" : hours(task.estimatedHours)}</span>{task.milestone && <><span>·</span><span>{task.milestone.title}</span></>}</div>{task.isBlocked && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">Waiting on: {task.blockedBy.map((blocker) => blocker.title).join(", ")}</p>}<div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4"><Link className="text-sm font-bold text-brand-600" to={`/workspaces/${workspaceId}/projects/${projectId}/tasks/${task._id}`}>Open details</Link><div className="flex gap-1">{canWriteTasks(role) && canChangeStatus(task) && <Select className="w-36 py-1.5" value={task.status} onChange={(e) => status(task, e.target.value)}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="completed" disabled={task.isBlocked}>Completed</option></Select>}{isLeader(role) && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setArchiveTarget(task)}>Archive</Button>}</div></div></Card>)}</div>}
  <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create task" description="Dependencies, milestone, and effort can be set immediately." size="lg"><TaskForm tasks={resource.data.tasks} milestones={resource.data.milestones} onSubmit={create} onCancel={() => setCreateOpen(false)} error={formError} busy={busy} /></Modal><ConfirmDialog open={Boolean(archiveTarget)} onClose={() => setArchiveTarget(null)} onConfirm={archive} title="Archive task?" description="Archived tasks stop contributing to active workload and milestone progress." confirmLabel="Archive task" busy={busy} />
  </div>;
}
