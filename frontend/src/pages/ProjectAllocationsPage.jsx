import { useState } from "react";
import { useParams } from "react-router-dom";
import { AllocationForm } from "../components/AllocationForm.jsx";
import { Badge } from "../components/Badges.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, LoadingState, Modal, PageHeader, StatCard } from "../components/ui.jsx";
import { errorMessage, normalizeApiError } from "../api/errors.js";
import { useApiResource } from "../hooks/useApiResource.js";
import { allocationService, resourceService } from "../services/resourceService.js";
import { taskService } from "../services/taskService.js";
import { formatDateTime, sentenceCase } from "../utils/formatters.js";
import { canWriteTasks } from "../utils/permissions.js";
import { useWorkspace } from "../workspace/WorkspaceContext.jsx";

export default function ProjectAllocationsPage() {
  const { workspaceId, projectId } = useParams();
  const { role } = useWorkspace();
  const resource = useApiResource(() => Promise.all([allocationService.list(workspaceId, projectId), resourceService.list(workspaceId), taskService.list(workspaceId, projectId)]).then(([allocations, resources, tasks]) => ({ allocations, resources, tasks })), [workspaceId, projectId]);
  const [conflictsOnly, setConflictsOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { notify } = useToast();
  const canWrite = canWriteTasks(role);

  if (resource.loading) return <LoadingState />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;
  const visible = conflictsOnly ? resource.data.allocations.filter((item) => item.conflict?.hasConflict) : resource.data.allocations;
  const showForm = (item = null) => { setEditing(item); setFormError(null); setOpen(true); };
  const submit = async (input) => {
    setBusy(true); setFormError(null);
    try { const result = editing ? await allocationService.update(workspaceId, projectId, editing.allocation._id, input) : await allocationService.create(workspaceId, projectId, input); notify(result.message); if (result.conflict?.hasConflict) notify(`Allocation saved with ${result.conflict.conflictReasons.length} conflict reason(s).`, "warning"); setOpen(false); await resource.reload(); }
    catch (error) { setFormError(normalizeApiError(error)); } finally { setBusy(false); }
  };
  const archive = async () => {
    setBusy(true);
    try { const result = await allocationService.archive(workspaceId, projectId, archiveTarget.allocation._id); notify(result.message); setArchiveTarget(null); await resource.reload(); }
    catch (error) { notify(errorMessage(error), "error"); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Capacity scheduling" title="Resource allocations" description="Reserve workspace resources for this project or one of its tasks. Conflicts remain visible and explainable." actions={canWrite && <Button onClick={() => showForm()} disabled={!resource.data.resources.length}>Create allocation</Button>} />
      <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Allocations" value={resource.data.allocations.length} /><StatCard label="Conflicting" value={resource.data.allocations.filter((item) => item.conflict?.hasConflict).length} tone="critical" /><StatCard label="Resources available" value={resource.data.resources.length} /></div>
      <label className="flex w-fit items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={conflictsOnly} onChange={(event) => setConflictsOnly(event.target.checked)} /> Show conflicts only</label>
      {!visible.length ? <EmptyState title={conflictsOnly ? "No conflicts" : "No allocations"} description={!resource.data.resources.length ? "Define a workspace resource before creating an allocation." : "Reserve a resource for this project or a linked task."} /> : <div className="space-y-4">{visible.map((item) => { const allocation = item.allocation; const conflict = item.conflict; return <Card key={allocation._id} className={`p-5 ${conflict.hasConflict ? "border-red-200 bg-red-50/30" : ""}`}><div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between"><div><div className="flex flex-wrap gap-2"><Badge value={allocation.resource.availabilityStatus} /><Badge value={conflict.hasConflict ? "critical" : "healthy"} label={conflict.hasConflict ? "Conflict" : "Within capacity"} /></div><h2 className="mt-3 text-lg font-bold">{allocation.resource.name}</h2><p className="mt-1 text-sm text-slate-500">{allocation.task ? `Task: ${allocation.task.title}` : "Project-level allocation"}</p><p className="mt-2 text-sm font-medium">{formatDateTime(allocation.startAt)} → {formatDateTime(allocation.endAt)}</p></div><div className="grid grid-cols-2 gap-2 text-center"><div className="rounded-xl bg-white px-4 py-3 shadow-sm"><p className="text-xl font-black">{allocation.quantity}</p><p className="text-[10px] uppercase text-slate-500">quantity</p></div><div className="rounded-xl bg-white px-4 py-3 shadow-sm"><p className="text-xl font-black">{conflict.peakAllocatedQuantity}</p><p className="text-[10px] uppercase text-slate-500">peak / {conflict.capacity}</p></div></div></div>{conflict.hasConflict && <div className="mt-4 rounded-xl border border-red-200 bg-white p-4"><p className="text-xs font-bold uppercase text-red-700">Deterministic reasons</p><div className="mt-2 flex flex-wrap gap-2">{conflict.conflictReasons.map((reason) => <Badge key={reason} value="critical" label={sentenceCase(reason)} />)}</div>{conflict.conflictWindows.map((window, index) => <p key={`${window.startAt}-${index}`} className="mt-2 text-xs text-slate-600">{formatDateTime(window.startAt)} – {formatDateTime(window.endAt)} · {window.allocatedQuantity} allocated</p>)}</div>}{canWrite && <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4"><Button size="sm" variant="secondary" onClick={() => showForm(item)}>Edit</Button><Button size="sm" variant="ghost" className="text-red-600" onClick={() => setArchiveTarget(item)}>Archive</Button></div>}</Card>; })}</div>}
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit allocation" : "Create allocation"}><AllocationForm key={editing?.allocation?._id || "new"} allocation={editing} resources={resource.data.resources} tasks={resource.data.tasks} onSubmit={submit} onCancel={() => setOpen(false)} error={formError} busy={busy} /></Modal>
      <ConfirmDialog open={Boolean(archiveTarget)} onClose={() => setArchiveTarget(null)} onConfirm={archive} title="Archive allocation?" description="It will stop participating in conflict calculations." confirmLabel="Archive allocation" busy={busy} />
    </div>
  );
}
