import { useState } from "react";
import { Link } from "react-router-dom";
import { normalizeApiError } from "../api/errors.js";
import { Badge } from "../components/Badges.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, EmptyState, ErrorState, Field, Input, LoadingState, Modal, PageHeader, Textarea } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { workspaceService } from "../services/workspaceService.js";

export default function WorkspacesPage() {
  const resource = useApiResource(() => workspaceService.list(), []);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { notify } = useToast();

  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError(null);
    try {
      const result = await workspaceService.create(form);
      notify(result.message); setOpen(false); setForm({ name: "", description: "" }); resource.reload();
    } catch (requestError) { setError(normalizeApiError(requestError)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Your organization" title="Workspaces" description="Choose a workspace or create a new environment for projects, people, and shared resources." actions={<Button onClick={() => setOpen(true)}>Create workspace</Button>} />
      {resource.loading ? <LoadingState /> : resource.error ? <ErrorState error={resource.error} onRetry={resource.reload} /> : !resource.data?.length ? <EmptyState title="No workspaces yet" description="Create your first workspace to begin managing projects." action={<Button onClick={() => setOpen(true)}>Create workspace</Button>} /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resource.data.filter((membership) => membership.workspace && !membership.workspace.isArchived).map((membership) => (
            <Link key={membership._id} to={`/workspaces/${membership.workspace._id}/overview`} className="group focus-ring rounded-2xl">
              <Card className="h-full p-5 transition group-hover:-translate-y-0.5 group-hover:border-indigo-200 group-hover:shadow-md">
                <div className="flex items-start justify-between gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-50 font-black text-indigo-700">{membership.workspace.name.slice(0, 2).toUpperCase()}</div><Badge value={membership.role} /></div>
                <h2 className="mt-5 text-lg font-bold text-slate-950">{membership.workspace.name}</h2>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">{membership.workspace.description || "No workspace description."}</p>
                <p className="mt-5 text-sm font-semibold text-brand-600">Open workspace →</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Create workspace" description="You will become the workspace owner.">
        {error && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error.message}</div>}
        <form className="space-y-4" onSubmit={submit}>
          <Field label="Workspace name" required error={error?.fieldErrors.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} minLength={2} maxLength={80} required /></Field>
          <Field label="Description" error={error?.fieldErrors.description}><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={300} /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create workspace"}</Button></div>
        </form>
      </Modal>
    </div>
  );
}
