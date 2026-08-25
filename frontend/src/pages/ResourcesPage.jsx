import { useState } from "react";
import { Badge, SeverityBadge } from "../components/Badges.jsx";
import { ResourceForm } from "../components/ResourceForm.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Input, LoadingState, Modal, PageHeader, StatCard } from "../components/ui.jsx";
import { errorMessage, normalizeApiError } from "../api/errors.js";
import { useApiResource } from "../hooks/useApiResource.js";
import { resourceService } from "../services/resourceService.js";
import { formatDateTime, sentenceCase, toDateTimeInput } from "../utils/formatters.js";
import { isLeader } from "../utils/permissions.js";
import { useWorkspace } from "../workspace/WorkspaceContext.jsx";

const initialWindow = () => {
  const start = new Date();
  const end = new Date(start.getTime() + 14 * 24 * 60 * 60 * 1000);
  return { startAt: toDateTimeInput(start), endAt: toDateTimeInput(end) };
};

export default function ResourcesPage() {
  const { workspace, role } = useWorkspace();
  const [window, setWindow] = useState(initialWindow);
  const resource = useApiResource(() => resourceService.list(workspace._id), [workspace._id]);
  const [report, setReport] = useState(null);
  const [reportError, setReportError] = useState(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { notify } = useToast();
  const leader = isLeader(role);

  if (resource.loading) return <LoadingState />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;

  const showForm = (value = null) => { setEditing(value); setFormError(null); setOpen(true); };
  const submit = async (input) => {
    setBusy(true); setFormError(null);
    try {
      const result = editing ? await resourceService.update(workspace._id, editing._id, input) : await resourceService.create(workspace._id, input);
      notify(result.message); setOpen(false); await resource.reload();
    } catch (error) { setFormError(normalizeApiError(error)); } finally { setBusy(false); }
  };
  const archive = async () => {
    setBusy(true);
    try { const result = await resourceService.archive(workspace._id, archiveTarget._id); notify(result.message); setArchiveTarget(null); await resource.reload(); }
    catch (error) { notify(errorMessage(error), "error"); } finally { setBusy(false); }
  };
  const loadConflicts = async () => {
    setReportBusy(true); setReportError(null);
    try { setReport(await resourceService.conflicts(workspace._id, new Date(window.startAt).toISOString(), new Date(window.endAt).toISOString())); }
    catch (error) { setReportError(normalizeApiError(error)); } finally { setReportBusy(false); }
  };

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Shared operations" title="Resources" description="Manage equipment, licenses, rooms, servers, and devices with capacity-aware availability." actions={leader && <Button onClick={() => showForm()}>Add resource</Button>} />
      <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Resources" value={resource.data.length} /><StatCard label="Available" value={resource.data.filter((item) => item.availabilityStatus === "available").length} tone="healthy" /><StatCard label="Needs attention" value={resource.data.filter((item) => item.availabilityStatus !== "available").length} tone="warning" /></div>
      {!resource.data.length ? <EmptyState title="No shared resources" description="Workspace leaders can define capacity-managed assets here." /> : <div className="grid gap-4 lg:grid-cols-2">{resource.data.map((item) => <Card key={item._id} className="p-5"><div className="flex items-start justify-between gap-3"><div><div className="flex flex-wrap gap-2"><Badge value={item.type} /><Badge value={item.availabilityStatus} /></div><h2 className="mt-3 text-lg font-bold">{item.name}</h2><p className="mt-1 text-sm text-slate-500">{item.description || "No description."}</p></div><div className="rounded-xl bg-slate-100 px-3 py-2 text-center"><p className="text-xl font-black">{item.capacity}</p><p className="text-[10px] font-bold uppercase text-slate-500">capacity</p></div></div>{leader && <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4"><Button size="sm" variant="secondary" onClick={() => showForm(item)}>Edit</Button><Button size="sm" variant="ghost" className="text-red-600" onClick={() => setArchiveTarget(item)}>Archive</Button></div>}</Card>)}</div>}
      {leader && <Card className="p-5"><div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"><div><h2 className="font-bold">Conflict report</h2><p className="mt-1 text-sm text-slate-500">Evaluate half-open allocation windows against simultaneous resource capacity.</p></div><div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><Input type="datetime-local" value={window.startAt} onChange={(event) => setWindow({ ...window, startAt: event.target.value })} /><Input type="datetime-local" value={window.endAt} onChange={(event) => setWindow({ ...window, endAt: event.target.value })} /><Button onClick={loadConflicts} disabled={reportBusy}>{reportBusy ? "Evaluating…" : "Evaluate"}</Button></div></div>{reportError && <div className="mt-4"><ErrorState error={reportError} onRetry={loadConflicts} /></div>}{report && <div className="mt-5"><div className="grid gap-3 sm:grid-cols-3"><StatCard label="Evaluated" value={report.totalResourcesEvaluated} /><StatCard label="Conflicting" value={report.conflictingResourceCount} tone={report.conflictingResourceCount ? "critical" : "healthy"} /><StatCard label="Window" value={`${formatDateTime(report.window.startAt)} – ${formatDateTime(report.window.endAt)}`} /></div>{!report.conflicts.length ? <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">No deterministic resource conflicts in this window.</p> : <div className="mt-4 space-y-3">{report.conflicts.map((entry) => <div key={entry.resource._id} className="rounded-xl border border-red-200 bg-red-50/60 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{entry.resource.name}</p><SeverityBadge severity={entry.conflict.conflictReasons.includes("CAPACITY_EXCEEDED") ? "critical" : "warning"} /></div><p className="mt-2 text-sm text-red-800">{entry.conflict.conflictReasons.map(sentenceCase).join(", ")}</p><p className="mt-2 text-xs text-slate-600">Peak {entry.conflict.peakAllocatedQuantity} / capacity {entry.conflict.capacity}; maximum excess {entry.conflict.maximumExcessQuantity}.</p></div>)}</div>}</div>}</Card>}
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit resource" : "Add shared resource"}><ResourceForm key={editing?._id || "new"} resource={editing} onSubmit={submit} onCancel={() => setOpen(false)} error={formError} busy={busy} /></Modal>
      <ConfirmDialog open={Boolean(archiveTarget)} onClose={() => setArchiveTarget(null)} onConfirm={archive} title="Archive resource?" description="Archiving fails while current or future active allocations exist." confirmLabel="Archive resource" busy={busy} />
    </div>
  );
}
