import { useState } from "react";
import { Button, Field, Input, Select, Textarea } from "./ui.jsx";

export function ResourceForm({ resource, onSubmit, onCancel, error, busy }) {
  const [form, setForm] = useState({
    name: resource?.name || "",
    type: resource?.type || "equipment",
    description: resource?.description || "",
    capacity: resource?.capacity ?? 1,
    availabilityStatus: resource?.availabilityStatus || "available",
  });

  const submit = (event) => {
    event.preventDefault();
    onSubmit({ ...form, capacity: Number(form.capacity) });
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error.message}</div>}
      <Field label="Resource name" required><Input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" required><Select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option value="equipment">Equipment</option><option value="software_license">Software license</option><option value="room">Room</option><option value="server">Server</option><option value="device">Device</option><option value="other">Other</option></Select></Field>
        <Field label="Capacity" hint="Maximum simultaneous quantity." required><Input required type="number" min="1" step="1" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} /></Field>
      </div>
      <Field label="Availability"><Select value={form.availabilityStatus} onChange={(event) => setForm({ ...form, availabilityStatus: event.target.value })}><option value="available">Available</option><option value="maintenance">Maintenance</option><option value="unavailable">Unavailable</option></Select></Field>
      <Field label="Description"><Textarea maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save resource"}</Button></div>
    </form>
  );
}
