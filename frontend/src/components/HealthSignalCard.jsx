import { SeverityBadge } from "./Badges.jsx";
import { Card } from "./ui.jsx";
import { sentenceCase } from "../utils/formatters.js";

export function HealthSignalCard({ signal }) {
  const evidenceCounts = [
    ["overdueTaskCount", "overdue tasks"],
    ["blockedTaskCount", "blocked tasks"],
    ["unestimatedTaskCount", "unestimated tasks"],
    ["openTaskCount", "open tasks"],
  ].filter(([key]) => signal.evidence?.[key] !== undefined);

  return (
    <Card className={`border-l-4 p-4 ${signal.severity === "critical" ? "border-l-red-500" : "border-l-amber-500"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-black uppercase tracking-wider text-slate-500">{sentenceCase(signal.ruleId)}</p><SeverityBadge severity={signal.severity} /></div>
      <p className="mt-3 text-sm font-semibold leading-6 text-slate-900">{signal.message}</p>
      {evidenceCounts.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{evidenceCounts.map(([key, label]) => <span key={key} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600"><strong>{signal.evidence[key]}</strong> {label}</span>)}</div>}
      <details className="mt-3"><summary className="cursor-pointer text-xs font-bold text-brand-600">View deterministic evidence</summary><pre className="subtle-scrollbar mt-2 max-h-64 overflow-auto rounded-xl bg-slate-950 p-3 text-xs leading-5 text-slate-200">{JSON.stringify(signal.evidence, null, 2)}</pre></details>
    </Card>
  );
}
