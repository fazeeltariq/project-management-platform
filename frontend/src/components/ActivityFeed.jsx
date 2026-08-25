import { Badge } from "./Badges.jsx";
import { EmptyState } from "./ui.jsx";
import { formatDateTime, sentenceCase } from "../utils/formatters.js";

export function ActivityFeed({ activities = [], compact = false }) {
  if (!activities.length) {
    return <EmptyState title="No activity yet" description="Changes made in this scope will appear here." />;
  }

  return (
    <div className="surface divide-y divide-slate-100 overflow-hidden">
      {activities.slice(0, compact ? 8 : undefined).map((activity) => (
        <article key={activity._id} className="flex gap-3 p-4">
          <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-500 ring-4 ring-brand-50" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-slate-900">
                {activity.actor?.name || "Workspace member"}
              </p>
              <Badge value="planned" label={sentenceCase(activity.action)} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {activity.project?.name && `${activity.project.name} · `}
              {activity.task?.title && `${activity.task.title} · `}
              {formatDateTime(activity.createdAt)}
            </p>
          </div>
        </article>
      ))}
    </div>
  );
}
