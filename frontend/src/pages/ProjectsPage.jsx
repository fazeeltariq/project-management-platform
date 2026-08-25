import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { normalizeApiError, errorMessage } from "../api/errors.js";
import { Badge } from "../components/Badges.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingState, Modal, PageHeader, Select, Textarea } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { projectService } from "../services/projectService.js";
import { formatDate, toDateInput } from "../utils/formatters.js";
import { isLeader } from "../utils/permissions.js";
import { useWorkspace } from "../workspace/WorkspaceContext.jsx";

const blankProject = { name: "", description: "", status: "planning", startDate: "", dueDate: "" };

export default function ProjectsPage() {
  const { workspaceId } = useParams();
  const { role } = useWorkspace();
  const resource = useApiResource(() => projectService.list(workspaceId), [workspaceId]);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankProject);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const { notify } = useToast();

  const openForm = (project = null) => {
    setEditing(project); setError(null);
    setForm(project ? { name: project.name, description: project.description || "", status: project.status, startDate: toDateInput(project.startDate), dueDate: toDateInput(project.dueDate) } : blankProject);
    setModal(true);
  };
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError(null);
    const input = { name: form.name, description: form.description, status: form.status, startDate: form.startDate || null, dueDate: form.dueDate || null };
    if (!editing) { if (!form.startDate) delete input.startDate; if (!form.dueDate) delete input.dueDate; }
    try {
      const result = editing ? await projectService.update(workspaceId, editing._id, input) : await projectService.create(workspaceId, input);
      notify(result.message); setModal(false); resource.reload();
    } catch (requestError) { setError(normalizeApiError(requestError)); } finally { setBusy(false); }
  };
  const archive = async () => {
    setBusy(true); try { const result = await projectService.archive(workspaceId, archiveTarget._id); notify(result.message); setArchiveTarget(null); resource.reload(); } catch (error_) { notify(errorMessage(error_), "error"); } finally { setBusy(false); }
  };

  return <div className="space-y-7"><PageHeader eyebrow="Delivery portfolio" title="Projects" description="Plan initiatives and drill into tasks, milestones, capacity, health, and resources." actions={isLeader(role) && <Button onClick={() => openForm()}>New project</Button>} />{resource.loading ? <LoadingState /> : resource.error ? <ErrorState error={resource.error} onRetry={resource.reload} /> : !resource.data?.length ? <EmptyState title="No active projects" description="Create a project to begin planning work." action={isLeader(role) && <Button onClick={() => openForm()}>Create project</Button>} /> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{resource.data.map((project) => <Card key={project._id} className="flex flex-col p-5"><div className="flex items-start justify-between gap-3"><Badge value={project.status} /><span className="text-xs text-slate-400">Due {formatDate(project.dueDate, "not set")}</span></div><h2 className="mt-4 text-lg font-bold text-slate-950">{project.name}</h2><p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">{project.description || "No project description."}</p><div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><Link className="text-sm font-bold text-brand-600" to={`/workspaces/${workspaceId}/projects/${project._id}/overview`}>Open project →</Link>{isLeader(role) && <div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => openForm(project)}>Edit</Button><Button size="sm" variant="ghost" className="text-red-600" onClick={() => setArchiveTarget(project)}>Archive</Button></div>}</div></Card>)}</div>}
  <Modal open={modal} onClose={() => setModal(false)} title={editing ? "Edit project" : "Create project"}><form className="space-y-4" onSubmit={submit}>{error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error.message}</div>}<Field label="Name" required error={error?.fieldErrors.name}><Input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field><Field label="Description"><Textarea maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field><Field label="Status"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="planning">Planning</option><option value="active">Active</option><option value="completed">Completed</option></Select></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Start date"><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field><Field label="Due date"><Input type="date" min={form.startDate || undefined} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field></div><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save project"}</Button></div></form></Modal>
  <ConfirmDialog open={Boolean(archiveTarget)} onClose={() => setArchiveTarget(null)} onConfirm={archive} title="Archive project?" description="The project and its active work will disappear from normal workspace operations views." confirmLabel="Archive" busy={busy} />
  </div>;
}
