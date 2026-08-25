import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { errorMessage } from "../api/errors.js";
import { Badge } from "../components/Badges.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { activityService } from "../services/activityService.js";
import { projectService } from "../services/projectService.js";
import { deriveProjectMemberIds, isLeader } from "../utils/permissions.js";
import { initials } from "../utils/formatters.js";
import { useWorkspace } from "../workspace/WorkspaceContext.jsx";

export default function ProjectMembersPage() {
  const { workspaceId, projectId } = useParams();
  const { members, role } = useWorkspace();
  const resource = useApiResource(() => Promise.all([projectService.workload(workspaceId, projectId), activityService.project(workspaceId, projectId)]).then(([workload, activities]) => ({ workload, activities })), [workspaceId, projectId]);
  const [busyId, setBusyId] = useState(null);
  const { notify } = useToast();
  const memberIdMap = useMemo(() => deriveProjectMemberIds(resource.data?.activities), [resource.data]);
  if (resource.loading) return <LoadingState />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.reload} />;
  const projectUserIds = new Set(resource.data.workload.map((row) => row.user?._id?.toString()));
  const rows = members.map((member) => ({ member, included: projectUserIds.has(member.user?._id?.toString()), projectMemberId: memberIdMap.get(member.user?._id?.toString()) }));
  const toggle = async (row) => { setBusyId(row.member._id); try { const result = row.included ? await projectService.removeMember(workspaceId, projectId, row.member._id) : await projectService.addMember(workspaceId, projectId, row.member._id); notify(result.message); resource.reload(); } catch (error) { notify(errorMessage(error), "error"); } finally { setBusyId(null); } };
  return <div className="space-y-7"><PageHeader eyebrow="Project access" title="Project members" description="Membership is derived from the project workload roster. Project-membership IDs used for assignment are reconstructed from the project audit log." />{!rows.length ? <EmptyState title="No workspace members" /> : <div className="grid gap-3 md:grid-cols-2">{rows.map((row) => <Card key={row.member._id} className="flex items-center justify-between gap-4 p-4"><div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-black text-indigo-700">{initials(row.member.user?.name)}</span><div className="min-w-0"><p className="truncate font-bold">{row.member.user?.name}</p><p className="truncate text-xs text-slate-500">{row.member.user?.email}</p><div className="mt-1 flex gap-1"><Badge value={row.member.role} />{row.included && <Badge value="active" label="Project member" />}</div></div></div>{isLeader(role) && <Button size="sm" variant={row.included ? "secondary" : "primary"} disabled={busyId === row.member._id} onClick={() => toggle(row)}>{row.included ? "Remove" : "Add"}</Button>}</Card>)}</div>}<Card className="border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"><strong>Backend limitation:</strong> there is no project-member list endpoint. Assignment works when the audit log contains the member-add event; legacy memberships may not expose the required project membership ID.</Card></div>;
}
