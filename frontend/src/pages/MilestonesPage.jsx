import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { errorMessage, normalizeApiError } from "../api/errors.js";
import { Badge } from "../components/Badges.jsx";
import { MilestoneForm } from "../components/MilestoneForm.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, LoadingState, Modal, PageHeader, ProgressBar } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { milestoneService } from "../services/milestoneService.js";
import { projectService } from "../services/projectService.js";
import { formatDate } from "../utils/formatters.js";
import { isLeader } from "../utils/permissions.js";
import { useWorkspace } from "../workspace/WorkspaceContext.jsx";

export default function MilestonesPage() {
  const { workspaceId, projectId } = useParams();
  const { role } = useWorkspace();
  const resource = useApiResource(() => Promise.all([milestoneService.list(workspaceId, projectId), projectService.workload(workspaceId, projectId)]).then(([milestones, members]) => ({ milestones, members })), [workspaceId, projectId]);
  const [open, setOpen] = useState(false); const [editing, setEditing] = useState(null); const [formError, setFormError] = useState(null); const [archiveTarget, setArchiveTarget] = useState(null); const [busy, setBusy] = useState(false); const { notify } = useToast();
  if (resource.loading) return <LoadingState />; if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;
  const openForm = (milestone = null) => { setEditing(milestone); setFormError(null); setOpen(true); };
  const submit = async (input) => { setBusy(true); setFormError(null); try { const result = editing ? await milestoneService.update(workspaceId, projectId, editing._id, input) : await milestoneService.create(workspaceId, projectId, input); notify(result.message); setOpen(false); resource.reload(); } catch (error) { setFormError(normalizeApiError(error)); } finally { setBusy(false); } };
  const status = async (milestone, next) => { try { const result = await milestoneService.updateStatus(workspaceId, projectId, milestone._id, next); notify(result.message); resource.reload(); } catch (error) { notify(errorMessage(error), "error"); } };
  const archive = async () => { setBusy(true); try { const result = await milestoneService.archive(workspaceId, projectId, archiveTarget._id); notify(result.message); setArchiveTarget(null); resource.reload(); } catch (error) { notify(errorMessage(error), "error"); } finally { setBusy(false); } };
  return <div className="space-y-7"><PageHeader eyebrow="Project lifecycle" title="Milestones" description="Important project goals with explicit status, linked-task progress, deadlines, and completion verification." actions={isLeader(role) && <Button onClick={() => openForm()}>Create milestone</Button>} />{!resource.data.milestones.length ? <EmptyState title="No milestones" description="Add a project goal and link tasks to it." /> : <div className="grid gap-4 lg:grid-cols-2">{resource.data.milestones.map((milestone) => <Card key={milestone._id} className={`p-5 ${milestone.isOverdue ? "border-red-200" : ""}`}><div className="flex items-center justify-between gap-2"><div className="flex gap-2"><Badge value={milestone.status} />{milestone.isOverdue && <Badge value="overdue" />}{milestone.readyForCompletion && <Badge value="healthy" label="Ready" />}</div><span className="text-xs text-slate-500">{formatDate(milestone.dueDate)}</span></div><Link className="mt-4 block text-lg font-bold hover:text-brand-600" to={`/workspaces/${workspaceId}/projects/${projectId}/milestones/${milestone._id}`}>{milestone.title}</Link><p className="mt-2 text-sm text-slate-500">{milestone.description || "No description."}</p><div className="mt-4"><ProgressBar value={milestone.completionPercentage || 0} tone={milestone.isOverdue ? "critical" : "brand"} label={`${milestone.completedTasks}/${milestone.totalTasks} tasks complete`} /></div>{isLeader(role) && <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><Button size="sm" variant="ghost" onClick={() => openForm(milestone)}>Edit</Button>{milestone.status !== "completed" ? <><Button size="sm" variant="secondary" onClick={() => status(milestone, milestone.status === "planned" ? "in_progress" : "planned")}>{milestone.status === "planned" ? "Start" : "Move to planned"}</Button><Button size="sm" onClick={() => status(milestone, "completed")} disabled={milestone.totalTasks > 0 && !milestone.readyForCompletion}>Complete</Button></> : <Button size="sm" variant="secondary" onClick={() => status(milestone, "in_progress")}>Reopen</Button>}<Button size="sm" variant="ghost" className="text-red-600" onClick={() => setArchiveTarget(milestone)}>Archive</Button></div>}</Card>)}</div>}
  <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit milestone" : "Create milestone"}><MilestoneForm key={editing?._id || "new"} milestone={editing} members={resource.data.members} onSubmit={submit} onCancel={() => setOpen(false)} error={formError} busy={busy} /></Modal><ConfirmDialog open={Boolean(archiveTarget)} onClose={() => setArchiveTarget(null)} onConfirm={archive} title="Archive milestone?" description="Linked tasks remain valid but the milestone leaves active project views." confirmLabel="Archive milestone" busy={busy} />
  </div>;
}
