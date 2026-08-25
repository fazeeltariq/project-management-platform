import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { errorMessage, normalizeApiError } from "../api/errors.js";
import { Badge } from "../components/Badges.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, Modal, PageHeader, ProgressBar, Select } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { workspaceService } from "../services/workspaceService.js";
import { hours, initials, percent } from "../utils/formatters.js";
import { isLeader } from "../utils/permissions.js";
import { useWorkspace } from "../workspace/WorkspaceContext.jsx";

export default function MembersPage() {
  const { workspaceId } = useParams();
  const { members, role, refreshWorkspace } = useWorkspace();
  const leader = isLeader(role);
  const workload = useApiResource(() => workspaceService.workload(workspaceId), [workspaceId], { enabled: leader, initialData: [] });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState({ email: "", role: "member" });
  const [editCapacity, setEditCapacity] = useState(null);
  const [capacity, setCapacity] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { notify } = useToast();
  const rowsByMembership = useMemo(() => new Map((workload.data || []).map((row) => [row.workspaceMemberId.toString(), row])), [workload.data]);

  const sendInvite = async (event) => { event.preventDefault(); setBusy(true); setFormError(null); try { const result = await workspaceService.invite(workspaceId, invite); notify(result.message); setInviteOpen(false); setInvite({ email: "", role: "member" }); } catch (error) { setFormError(normalizeApiError(error)); } finally { setBusy(false); } };
  const updateRole = async (member, newRole) => { try { const result = await workspaceService.updateRole(workspaceId, member._id, newRole); notify(result.message); refreshWorkspace(); } catch (error) { notify(errorMessage(error), "error"); } };
  const saveCapacity = async (event) => { event.preventDefault(); setBusy(true); try { const value = capacity === "" ? null : Number(capacity); const result = await workspaceService.updateCapacity(workspaceId, editCapacity._id, value); notify(result.message); setEditCapacity(null); refreshWorkspace(); workload.reload(); } catch (error) { notify(errorMessage(error), "error"); } finally { setBusy(false); } };
  const remove = async () => { setBusy(true); try { const result = await workspaceService.removeMember(workspaceId, removeTarget._id); notify(result.message); setRemoveTarget(null); refreshWorkspace(); workload.reload(); } catch (error) { notify(errorMessage(error), "error"); } finally { setBusy(false); } };

  return <div className="space-y-7"><PageHeader eyebrow="People operations" title="Members & workload" description="Manage roles, weekly capacity, and calculated workload from active assigned tasks." actions={leader && <Button onClick={() => setInviteOpen(true)}>Invite member</Button>} />{workload.error && <ErrorState error={workload.error} onRetry={workload.reload} />}{!members.length ? <EmptyState title="No members" /> : <div className="space-y-3">{members.map((member) => { const row = rowsByMembership.get(member._id.toString()); const utilization = row?.utilizationPercentage; const tone = utilization > 125 ? "critical" : utilization > 100 ? "warning" : "healthy"; const canEditTarget = leader && member.role !== "owner" && !(role === "admin" && member.role === "admin"); return <Card key={member._id} className="p-4 sm:p-5"><div className="grid gap-4 lg:grid-cols-[1.1fr_0.8fr_1.2fr_auto]"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-indigo-100 text-xs font-black text-indigo-700">{initials(member.user?.name)}</span><div><p className="font-bold text-slate-900">{member.user?.name || "Unknown user"}</p><p className="text-sm text-slate-500">{member.user?.email}</p></div></div><div className="flex items-center gap-2"><Badge value={member.role} />{canEditTarget && <Select className="max-w-32 py-1.5" value={member.role} onChange={(e) => updateRole(member, e.target.value)}><option value="admin" disabled={role === "admin"}>Admin</option><option value="member">Member</option><option value="viewer">Viewer</option></Select>}</div><div>{leader ? workload.loading ? <p className="text-sm text-slate-400">Loading workload…</p> : <><div className="flex justify-between text-sm"><span className="text-slate-500">{row?.activeTaskCount || 0} active tasks · {hours(row?.assignedEstimatedHours)}</span><strong>{percent(utilization)}</strong></div><div className="mt-2"><ProgressBar value={Math.min(utilization || 0, 100)} tone={tone} /></div><p className="mt-1 text-xs text-slate-500">Capacity: {member.weeklyCapacityHours === null ? "not configured" : hours(member.weeklyCapacityHours)}{row?.hasUnestimatedWork ? " · includes unestimated work" : ""}</p></> : <p className="text-sm text-slate-500">Capacity: {member.weeklyCapacityHours === null ? "not configured" : hours(member.weeklyCapacityHours)}</p>}</div><div className="flex justify-end gap-1">{leader && <Button size="sm" variant="ghost" onClick={() => { setEditCapacity(member); setCapacity(member.weeklyCapacityHours ?? ""); }}>Capacity</Button>}{canEditTarget && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setRemoveTarget(member)}>Remove</Button>}</div></div></Card>; })}</div>}
  <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite workspace member" description="The invitation expires after seven days."><form className="space-y-4" onSubmit={sendInvite}>{formError && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError.message}</div>}<Field label="Email" required><Input type="email" required value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></Field><Field label="Role"><Select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}><option value="member">Member</option><option value="viewer">Viewer</option><option value="admin">Admin</option></Select></Field><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setInviteOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send invitation"}</Button></div></form></Modal>
  <Modal open={Boolean(editCapacity)} onClose={() => setEditCapacity(null)} title={`Capacity for ${editCapacity?.user?.name || "member"}`} description="Utilization is calculated from estimated active assigned work."><form className="space-y-4" onSubmit={saveCapacity}><Field label="Weekly capacity hours" hint="Clear the field to mark capacity as missing. Use 0 to mark the member unavailable."><Input type="number" min="0" max="168" step="0.25" value={capacity} onChange={(e) => setCapacity(e.target.value)} /></Field><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setEditCapacity(null)}>Cancel</Button><Button type="submit" disabled={busy}>Save capacity</Button></div></form></Modal>
  <ConfirmDialog open={Boolean(removeTarget)} onClose={() => setRemoveTarget(null)} onConfirm={remove} title="Remove workspace member?" description={`${removeTarget?.user?.name || "This member"} will lose access to the workspace.`} confirmLabel="Remove member" busy={busy} />
  </div>;
}
