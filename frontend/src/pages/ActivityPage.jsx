import { useParams } from "react-router-dom";
import { ActivityFeed } from "../components/ActivityFeed.jsx";
import { ErrorState, LoadingState, PageHeader } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { activityService } from "../services/activityService.js";

export default function ActivityPage() {
  const { workspaceId } = useParams();
  const resource = useApiResource(() => activityService.workspace(workspaceId), [workspaceId]);
  return <div className="space-y-7"><PageHeader eyebrow="Audit trail" title="Workspace activity" description="A chronological record of project, task, member, resource, and onboarding changes." />{resource.loading ? <LoadingState /> : resource.error ? <ErrorState error={resource.error} onRetry={resource.reload} /> : <ActivityFeed activities={resource.data} />}</div>;
}
