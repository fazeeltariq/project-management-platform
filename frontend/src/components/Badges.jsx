import { cn, sentenceCase } from "../utils/formatters.js";

const palettes = {
  healthy: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  completed: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  available: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  warning: "bg-amber-100 text-amber-800 ring-amber-200",
  maintenance: "bg-amber-100 text-amber-800 ring-amber-200",
  overdue: "bg-red-100 text-red-800 ring-red-200",
  critical: "bg-red-100 text-red-800 ring-red-200",
  at_risk: "bg-red-100 text-red-800 ring-red-200",
  unavailable: "bg-red-100 text-red-800 ring-red-200",
  urgent: "bg-red-100 text-red-800 ring-red-200",
  high: "bg-orange-100 text-orange-800 ring-orange-200",
  active: "bg-indigo-100 text-indigo-800 ring-indigo-200",
  in_progress: "bg-indigo-100 text-indigo-800 ring-indigo-200",
  configured: "bg-indigo-100 text-indigo-800 ring-indigo-200",
  planned: "bg-slate-100 text-slate-700 ring-slate-200",
  planning: "bg-slate-100 text-slate-700 ring-slate-200",
  todo: "bg-slate-100 text-slate-700 ring-slate-200",
  medium: "bg-sky-100 text-sky-800 ring-sky-200",
  low: "bg-slate-100 text-slate-600 ring-slate-200",
  missing: "bg-amber-100 text-amber-800 ring-amber-200",
  blocked: "bg-red-100 text-red-800 ring-red-200",
};

export function Badge({ value, label, className }) {
  const key = value?.toString().toLowerCase() || "default";
  return (
    <span className={cn(
      "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset",
      palettes[key] || "bg-slate-100 text-slate-700 ring-slate-200",
      className,
    )}>{label || sentenceCase(value)}</span>
  );
}

export function HealthBadge({ status }) {
  return <Badge value={status} />;
}

export function SeverityBadge({ severity }) {
  return <Badge value={severity} />;
}
