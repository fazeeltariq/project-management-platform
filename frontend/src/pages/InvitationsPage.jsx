import { useState } from "react";
import { Badge } from "../components/Badges.jsx";
import { useToast } from "../components/Toast.jsx";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { workspaceService } from "../services/workspaceService.js";
import { errorMessage } from "../api/errors.js";
import { formatDate } from "../utils/formatters.js";

export default function InvitationsPage() {
  const resource = useApiResource(() => workspaceService.invitations(), []);
  const [busyId, setBusyId] = useState(null);
  const { notify } = useToast();

  const act = async (invitation, action) => {
    setBusyId(invitation._id);
    try {
      const result = action === "accept" ? await workspaceService.acceptInvitation(invitation._id) : await workspaceService.rejectInvitation(invitation._id);
      notify(result.onboardingProcess ? "Invitation accepted and onboarding started." : result.message);
      resource.reload();
    } catch (error) { notify(errorMessage(error), "error"); } finally { setBusyId(null); }
  };

  return <div className="space-y-7"><PageHeader eyebrow="Membership" title="Invitations" description="Review pending workspace invitations sent to your account." />{resource.loading ? <LoadingState /> : resource.error ? <ErrorState error={resource.error} onRetry={resource.reload} /> : !resource.data?.length ? <EmptyState title="No pending invitations" description="New workspace invitations will appear here." /> : <div className="space-y-3">{resource.data.map((invite) => <Card key={invite._id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex items-center gap-2"><h2 className="font-bold text-slate-950">{invite.workspace?.name || "Workspace invitation"}</h2><Badge value={invite.role} /></div><p className="mt-1 text-sm text-slate-500">Expires {formatDate(invite.expiresAt)}</p></div><div className="flex gap-2"><Button variant="secondary" disabled={busyId === invite._id} onClick={() => act(invite, "reject")}>Reject</Button><Button disabled={busyId === invite._id} onClick={() => act(invite, "accept")}>Accept</Button></div></Card>)}</div>}</div>;
}
