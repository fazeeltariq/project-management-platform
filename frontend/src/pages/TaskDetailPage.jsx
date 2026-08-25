import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { errorMessage, normalizeApiError } from "../api/errors.js";
import { ActivityFeed } from "../components/ActivityFeed.jsx";
import { Badge } from "../components/Badges.jsx";
import { CommentThread } from "../components/CommentThread.jsx";
import { TaskForm } from "../components/TaskForm.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, ConfirmDialog, ErrorState, Field, LoadingState, Modal, PageHeader, Select, Tabs } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { activityService } from "../services/activityService.js";
import { allocationService } from "../services/resourceService.js";
import { commentService } from "../services/commentService.js";
import { milestoneService } from "../services/milestoneService.js";
import { projectService } from "../services/projectService.js";
import { taskService } from "../services/taskService.js";
import { deriveProjectMemberIds, canWriteTasks, isLeader } from "../utils/permissions.js";
import { formatDate, formatDateTime, hours } from "../utils/formatters.js";
import { useWorkspace } from "../workspace/WorkspaceContext.jsx";

export default function TaskDetailPage() {
  const { workspaceId, projectId, taskId } = useParams();
  const { role } = useWorkspace();
  const { user } = useAuth();
  const navigate = useNavigate();
  const resource = useApiResource(() => Promise.all([
    taskService.get(workspaceId, projectId, taskId), taskService.list(workspaceId, projectId),
    milestoneService.list(workspaceId, projectId), commentService.list(workspaceId, projectId, taskId),
    activityService.task(workspaceId, projectId, taskId), projectService.workload(workspaceId, projectId),
    activityService.project(workspaceId, projectId), allocationService.list(workspaceId, projectId, { taskId }),
  ]).then(([task, tasks, milestones, comments, activities, workload, projectActivities, allocations]) => ({ task, tasks, milestones, comments, activities, workload, projectActivities, allocations })), [workspaceId, projectId, taskId]);
  const [tab, setTab] = useState("details");
  const [editOpen, setEditOpen] = useState(false);
  const [dependenciesOpen, setDependenciesOpen] = useState(false);
  const [dependencyIds, setDependencyIds] = useState([]);
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const { notify } = useToast();
  const projectMemberIds = useMemo(() => deriveProjectMemberIds(resource.data?.projectActivities), [resource.data]);

  if (resource.loading) return <LoadingState label="Loading task…" />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;
  const { task, tasks, milestones, comments, activities, workload, allocations } = resource.data;
  const canEdit = canWriteTasks(role);
  const canStatus = canEdit && (role !== "member" || task.assignedTo?._id?.toString() === user?._id?.toString());
  const assignmentCandidates = workload.map((row) => ({ ...row, projectMemberId: projectMemberIds.get(row.user?._id?.toString()) })).filter((row) => row.projectMemberId);
  const mutate = async (work, success) => { setBusy(true); try { const result = await work(); notify(result.message || success); resource.reload(); return true; } catch (error) { notify(errorMessage(error), "error"); return false; } finally { setBusy(false); } };
  const update = async (input) => { setBusy(true); setFormError(null); try { const result = await taskService.update(workspaceId, projectId, taskId, input); notify(result.message); setEditOpen(false); resource.reload(); } catch (error) { setFormError(normalizeApiError(error)); } finally { setBusy(false); } };
  const saveDependencies = async () => { if (await mutate(() => taskService.replaceDependencies(workspaceId, projectId, taskId, dependencyIds), "Dependencies updated")) setDependenciesOpen(false); };
  const createComment = async (input) => mutate(() => commentService.create(workspaceId, projectId, taskId, input), "Comment added");
  const updateComment = async (commentId, content) => mutate(() => commentService.update(workspaceId, projectId, taskId, commentId, content), "Comment updated");
  const deleteComment = async (commentId) => mutate(() => commentService.remove(workspaceId, projectId, taskId, commentId), "Comment deleted");
  const archive = async () => { if (await mutate(() => taskService.archive(workspaceId, projectId, taskId), "Task archived")) navigate(`/workspaces/${workspaceId}/projects/${projectId}/tasks`); };

  return <div className="space-y-6"><div><Link className="text-sm font-bold text-brand-600" to={`/workspaces/${workspaceId}/projects/${projectId}/tasks`}>← Back to tasks</Link></div><PageHeader eyebrow="Task detail" title={task.title} description={task.description || "No description provided."} actions={<div className="flex gap-2">{canEdit && <Button variant="secondary" onClick={() => { setFormError(null); setEditOpen(true); }}>Edit</Button>}{isLeader(role) && <Button variant="danger" onClick={() => setArchiveOpen(true)}>Archive</Button>}</div>} /><div className="flex flex-wrap gap-2"><Badge value={task.status} /><Badge value={task.priority} />{task.isBlocked && <Badge value="blocked" label={`Blocked by ${task.blockedBy.length}`} />}{task.milestone && <Badge value="active" label={task.milestone.title} />}</div>{task.isBlocked && <Card className="border-red-200 bg-red-50 p-4"><p className="font-bold text-red-900">This task is blocked</p><p className="mt-1 text-sm text-red-700">Complete these direct prerequisites first: {task.blockedBy.map((item) => item.title).join(", ")}.</p></Card>}<Tabs active={tab} onChange={setTab} items={[{ value: "details", label: "Details" }, { value: "comments", label: `Comments (${comments.length})` }, { value: "activity", label: "Activity" }, { value: "allocations", label: `Allocations (${allocations.length})` }]} />{tab === "details" && <div className="grid gap-5 lg:grid-cols-[1fr_0.9fr]"><Card className="p-5"><dl className="grid gap-5 sm:grid-cols-2"><div><dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Assignee</dt><dd className="mt-1 font-semibold">{task.assignedTo?.name || "Unassigned"}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Estimated effort</dt><dd className="mt-1 font-semibold">{task.estimatedHours === null ? "Not estimated" : hours(task.estimatedHours)}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Due date</dt><dd className="mt-1 font-semibold">{formatDate(task.dueDate)}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Completed</dt><dd className="mt-1 font-semibold">{formatDateTime(task.completedAt, "Not completed")}</dd></div></dl>{canStatus && <div className="mt-6 border-t border-slate-100 pt-5"><Field label="Task status"><Select value={task.status} onChange={(e) => mutate(() => taskService.updateStatus(workspaceId, projectId, taskId, e.target.value), "Status updated")}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="completed" disabled={task.isBlocked}>Completed</option></Select></Field></div>}{canEdit && <div className="mt-4"><Field label="Assign member" hint={!assignmentCandidates.length ? "The backend exposes project-member IDs only through member activity records." : undefined}><Select value="" disabled={!assignmentCandidates.length} onChange={(e) => e.target.value && mutate(() => taskService.assign(workspaceId, projectId, taskId, e.target.value), "Task assigned")}><option value="">Choose a project member</option>{assignmentCandidates.map((row) => <option key={row.projectMemberId} value={row.projectMemberId}>{row.user.name}</option>)}</Select></Field></div>}</Card><Card className="p-5"><div className="flex items-center justify-between"><h2 className="font-bold">Dependencies</h2>{canEdit && <Button size="sm" variant="secondary" onClick={() => { setDependencyIds(task.dependsOn.map((item) => item._id || item)); setDependenciesOpen(true); }}>Edit</Button>}</div>{!task.dependsOn.length ? <p className="mt-4 text-sm text-slate-500">No dependencies.</p> : <div className="mt-4 space-y-2">{task.dependsOn.map((dependency) => <div key={dependency._id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3"><span className="text-sm font-semibold">{dependency.title}</span><Badge value={dependency.status} /></div>)}</div>}</Card></div>}{tab === "comments" && <CommentThread comments={comments} currentUser={user} canComment={canEdit} isLeader={isLeader(role)} onCreate={createComment} onUpdate={updateComment} onDelete={deleteComment} busy={busy} />}{tab === "activity" && <ActivityFeed activities={activities} />}{tab === "allocations" && (!allocations.length ? <Card className="p-5 text-sm text-slate-500">No resource allocations are linked to this task.</Card> : <div className="space-y-3">{allocations.map((entry) => <Card key={entry.allocation._id} className="p-4"><div className="flex items-center justify-between gap-3"><div><p className="font-bold">{entry.allocation.resource?.name || "Resource"}</p><p className="mt-1 text-xs text-slate-500">{formatDateTime(entry.allocation.startAt)} – {formatDateTime(entry.allocation.endAt)}</p></div><Badge value={entry.conflict.hasConflict ? "critical" : "healthy"} label={entry.conflict.hasConflict ? "Conflict" : "Clear"} /></div></Card>)}</div>)}
  <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit task" size="lg"><TaskForm task={task} tasks={tasks} milestones={milestones} onSubmit={update} onCancel={() => setEditOpen(false)} error={formError} busy={busy} /></Modal><Modal open={dependenciesOpen} onClose={() => setDependenciesOpen(false)} title="Replace dependencies" description="This replaces the complete dependency set. Circular and cross-project relationships are rejected."><div className="max-h-80 space-y-2 overflow-y-auto">{tasks.filter((candidate) => candidate._id !== taskId).map((candidate) => <label key={candidate._id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm"><span>{candidate.title}</span><input type="checkbox" checked={dependencyIds.includes(candidate._id)} onChange={(e) => setDependencyIds(e.target.checked ? [...dependencyIds, candidate._id] : dependencyIds.filter((id) => id !== candidate._id))} /></label>)}</div><div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setDependenciesOpen(false)}>Cancel</Button><Button onClick={saveDependencies} disabled={busy}>Save dependencies</Button></div></Modal><ConfirmDialog open={archiveOpen} onClose={() => setArchiveOpen(false)} onConfirm={archive} title="Archive task?" description="The task will stop contributing to active workload and milestone progress." confirmLabel="Archive task" busy={busy} />
  </div>;
}
