import { useParams } from "react-router-dom";
import { ActivityFeed } from "../components/ActivityFeed.jsx";
import { ErrorState, LoadingState, PageHeader } from "../components/ui.jsx";
import { useApiResource } from "../hooks/useApiResource.js";
import { activityService } from "../services/activityService.js";

export default function ProjectActivityPage() {
  const { workspaceId, projectId } = useParams();
  const resource = useApiResource(() => activityService.project(workspaceId, projectId), [workspaceId, projectId]);
  return <div className="space-y-7"><PageHeader eyebrow="Project history" title="Activity" description="Task, milestone, member, comment, and allocation events for this project." />{resource.loading ? <LoadingState /> : resource.error ? <ErrorState error={resource.error} onRetry={resource.reload} /> : <ActivityFeed activities={resource.data} />}</div>;
}
