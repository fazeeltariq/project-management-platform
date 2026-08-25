import { useState } from "react";
import { Button, Field, Input, Select } from "./ui.jsx";
import { toDateTimeInput } from "../utils/formatters.js";

const defaultStart = () => {
  const date = new Date();
  date.setMinutes(Math.ceil(date.getMinutes() / 30) * 30, 0, 0);
  return toDateTimeInput(date);
};

export function AllocationForm({ allocation, resources = [], tasks = [], onSubmit, onCancel, error, busy }) {
  const current = allocation?.allocation || allocation;
  const initialStart = current?.startAt ? toDateTimeInput(current.startAt) : defaultStart();
  const [form, setForm] = useState({
    resourceId: current?.resource?._id || current?.resource || resources[0]?._id || "",
    taskId: current?.task?._id || current?.task || "",
    quantity: current?.quantity ?? 1,
    startAt: initialStart,
    endAt: current?.endAt ? toDateTimeInput(current.endAt) : toDateTimeInput(new Date(new Date(initialStart).getTime() + 60 * 60 * 1000)),
  });

  const submit = (event) => {
    event.preventDefault();
    const input = {
      taskId: form.taskId || null,
      quantity: Number(form.quantity),
      startAt: new Date(form.startAt).toISOString(),
      endAt: new Date(form.endAt).toISOString(),
    };
    if (!current) input.resourceId = form.resourceId;
    onSubmit(input);
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error.message}</div>}
      <Field label="Shared resource" required><Select required disabled={Boolean(current)} value={form.resourceId} onChange={(event) => setForm({ ...form, resourceId: event.target.value })}><option value="">Select a resource</option>{resources.map((resource) => <option key={resource._id} value={resource._id}>{resource.name} · capacity {resource.capacity}</option>)}</Select></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Quantity" required><Input required type="number" min="1" step="1" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></Field>
        <Field label="Linked task" hint="Optional; must belong to this project."><Select value={form.taskId} onChange={(event) => setForm({ ...form, taskId: event.target.value })}><option value="">Project-level allocation</option>{tasks.map((task) => <option key={task._id} value={task._id}>{task.title}</option>)}</Select></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts" required><Input required type="datetime-local" value={form.startAt} onChange={(event) => setForm({ ...form, startAt: event.target.value })} /></Field>
        <Field label="Ends" required><Input required type="datetime-local" min={form.startAt} value={form.endAt} onChange={(event) => setForm({ ...form, endAt: event.target.value })} /></Field>
      </div>
      <p className="rounded-lg bg-indigo-50 p-3 text-xs leading-5 text-indigo-800">Conflicting allocations are allowed by the backend and returned with deterministic conflict evidence.</p>
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={busy || !resources.length}>{busy ? "Saving…" : "Save allocation"}</Button></div>
    </form>
  );
}
