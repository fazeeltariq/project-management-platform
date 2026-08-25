import { useState } from "react";
import { Button, Field, Input, Select, Textarea } from "./ui.jsx";

const blankStep = () => ({ title: "", description: "", dueAfterDays: 7, responsibleParty: "member" });

export function OnboardingTemplateForm({ template, onSubmit, onCancel, error, busy }) {
  const [form, setForm] = useState({
    name: template?.name || "",
    description: template?.description || "",
    steps: template?.steps?.map((step) => ({ title: step.title, description: step.description || "", dueAfterDays: step.dueAfterDays, responsibleParty: step.responsibleParty })) || [blankStep()],
  });
  const updateStep = (index, field, value) => setForm({ ...form, steps: form.steps.map((step, position) => position === index ? { ...step, [field]: value } : step) });
  const submit = (event) => {
    event.preventDefault();
    onSubmit({ ...form, steps: form.steps.map((step) => ({ ...step, dueAfterDays: Number(step.dueAfterDays) })) });
  };

  return (
    <form className="space-y-5" onSubmit={submit}>
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error.message}</div>}
      <Field label="Template name" required><Input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
      <Field label="Description"><Textarea maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
      <div className="space-y-3">
        <div className="flex items-center justify-between"><div><p className="font-bold">Ordered steps</p><p className="text-xs text-slate-500">Existing processes keep their original snapshot when this template changes.</p></div><Button size="sm" variant="secondary" onClick={() => setForm({ ...form, steps: [...form.steps, blankStep()] })} disabled={form.steps.length >= 50}>Add step</Button></div>
        {form.steps.map((step, index) => <div key={index} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="mb-3 flex items-center justify-between"><p className="text-xs font-bold uppercase text-slate-500">Step {index + 1}</p>{form.steps.length > 1 && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setForm({ ...form, steps: form.steps.filter((_, position) => position !== index) })}>Remove</Button>}</div><div className="space-y-3"><Field label="Title" required><Input required minLength={2} maxLength={150} value={step.title} onChange={(event) => updateStep(index, "title", event.target.value)} /></Field><Field label="Description"><Textarea maxLength={1000} value={step.description} onChange={(event) => updateStep(index, "description", event.target.value)} /></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Due after days" required><Input required type="number" min="1" step="1" value={step.dueAfterDays} onChange={(event) => updateStep(index, "dueAfterDays", event.target.value)} /></Field><Field label="Responsible party"><Select value={step.responsibleParty} onChange={(event) => updateStep(index, "responsibleParty", event.target.value)}><option value="member">New member</option><option value="supervisor">Supervisor</option></Select></Field></div></div></div>)}
      </div>
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : template ? "Save as next version" : "Create template"}</Button></div>
    </form>
  );
}
