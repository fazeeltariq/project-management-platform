import { useState } from "react";
import { Button, Field, Input, Select, Textarea } from "./ui.jsx";
import { toDateInput } from "../utils/formatters.js";

export function TaskForm({ task, tasks = [], milestones = [], onSubmit, onCancel, error, busy }) {
  const [form, setForm] = useState({
    title: task?.title || "",
    description: task?.description || "",
    priority: task?.priority || "medium",
    dueDate: toDateInput(task?.dueDate),
    milestone: task?.milestone?._id || task?.milestone || "",
    estimatedHours: task?.estimatedHours ?? "",
    dependsOn: task?.dependsOn?.map((dependency) => dependency._id || dependency) || [],
  });
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = (event) => {
    event.preventDefault();
    const input = {
      title: form.title,
      description: form.description,
      priority: form.priority,
      dueDate: form.dueDate || null,
      milestone: form.milestone || null,
      estimatedHours: form.estimatedHours === "" ? null : Number(form.estimatedHours),
    };
    if (!task) {
      input.dependsOn = form.dependsOn;
      if (!form.dueDate) delete input.dueDate;
      if (form.estimatedHours === "") delete input.estimatedHours;
    }
    onSubmit(input);
  };
  const candidates = tasks.filter((candidate) => candidate._id !== task?._id && candidate.status !== "completed");

  return (
    <form className="space-y-4" onSubmit={submit}>
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error.message}</div>}
      <Field label="Title" required error={error?.fieldErrors.title}><Input required minLength={2} maxLength={150} value={form.title} onChange={(e) => change("title", e.target.value)} /></Field>
      <Field label="Description"><Textarea maxLength={1000} value={form.description} onChange={(e) => change("description", e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Priority"><Select value={form.priority} onChange={(e) => change("priority", e.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></Select></Field><Field label="Due date"><Input type="date" value={form.dueDate} onChange={(e) => change("dueDate", e.target.value)} /></Field></div>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Milestone"><Select value={form.milestone} onChange={(e) => change("milestone", e.target.value)}><option value="">No milestone</option>{milestones.filter((milestone) => milestone.status !== "completed" || milestone._id === form.milestone).map((milestone) => <option key={milestone._id} value={milestone._id}>{milestone.title}</option>)}</Select></Field><Field label="Estimated hours" hint="Leave blank when the effort is not yet known."><Input type="number" min="0" step="0.25" value={form.estimatedHours} onChange={(e) => change("estimatedHours", e.target.value)} /></Field></div>
      {!task && candidates.length > 0 && <Field label="Dependencies" hint="The task will be blocked while any selected dependency is unfinished."><div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">{candidates.map((candidate) => <label key={candidate._id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.dependsOn.includes(candidate._id)} onChange={(e) => change("dependsOn", e.target.checked ? [...form.dependsOn, candidate._id] : form.dependsOn.filter((id) => id !== candidate._id))} /><span>{candidate.title}</span></label>)}</div></Field>}
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : task ? "Save changes" : "Create task"}</Button></div>
    </form>
  );
}
