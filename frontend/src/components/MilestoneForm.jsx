import { useState } from "react";
import { Button, Field, Input, Select, Textarea } from "./ui.jsx";
import { toDateInput } from "../utils/formatters.js";

export function MilestoneForm({ milestone, members = [], onSubmit, onCancel, error, busy }) {
  const [form, setForm] = useState({ title: milestone?.title || "", description: milestone?.description || "", dueDate: toDateInput(milestone?.dueDate), owner: milestone?.owner?._id || milestone?.owner || "" });
  const submit = (event) => { event.preventDefault(); onSubmit({ title: form.title, description: form.description, dueDate: form.dueDate, owner: form.owner || null }); };
  return <form className="space-y-4" onSubmit={submit}>{error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error.message}</div>}<Field label="Title" required><Input required minLength={2} maxLength={150} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field><Field label="Description"><Textarea maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field><Field label="Due date" required><Input type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field><Field label="Owner" hint="Milestone owners must already belong to the project."><Select value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })}><option value="">No owner</option>{members.map((member) => <option key={member.user._id} value={member.user._id}>{member.user.name}</option>)}</Select></Field><div className="flex justify-end gap-2"><Button variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save milestone"}</Button></div></form>;
}
