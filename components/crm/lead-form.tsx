"use client";

import { useRef, useState, type FormEvent } from "react";
import { PlusIcon, XmarkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { isLeadSet, isLeadStatus, type Field, type LeadDetail, type LeadSet, type LeadStatus } from "@/lib/leads";
import { LeadSetOptions, message, mutate, StatusOptions } from "./shared";

export function LeadForm({ lead, initialSet = "raw", close, saved }: {
  lead?: LeadDetail;
  initialSet?: LeadSet;
  close: () => void;
  saved: (lead: LeadDetail) => void;
}) {
  const [name, setName] = useState(lead?.name ?? "");
  const [level, setLevel] = useState(lead?.level ?? "");
  const [status, setStatus] = useState<LeadStatus>("new");
  const [leadSet, setLeadSet] = useState(initialSet);
  const [fields, setFields] = useState(() => (lead?.fields ?? []).map((field, id) => ({ field, id })));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nextId = useRef(fields.length);
  const nameInput = useRef<HTMLInputElement>(null);
  const nextFieldFocus = useRef<number | null>(null);
  const requestId = useRef("");

  function changeField(id: number, part: 0 | 1, value: string) {
    setFields(current => current.map(item => {
      if (item.id !== id) return item;
      const field: Field = [...item.field];
      field[part] = value;
      return { ...item, field };
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const values = { name, level, fields: fields.map(item => item.field) };
      const payload = lead
        ? { action: "lead", id: lead.id, ...values }
        : { action: "create-lead", key: requestId.current ||= crypto.randomUUID(), leadSet, status, ...values };
      saved(await mutate<LeadDetail>(payload));
    } catch (error) {
      setError(message(error));
    } finally {
      setSaving(false);
    }
  }

  const form = <form className={lead ? "record-section edit-fields" : "edit-fields"} onSubmit={submit}>
    {lead && <h3>Edit lead fields</h3>}
    <label className="form-label">{lead ? "Display name" : "Lead name"}
      <Input ref={nameInput} value={name} required={!lead} disabled={saving} onChange={event => {
        event.target.setCustomValidity("");
        setName(event.target.value);
      }} onBlur={event => {
        if (!lead) event.target.setCustomValidity(event.target.value.trim() ? "" : "Enter a lead name.");
      }} />
    </label>
    <label className="form-label">{lead ? "Level" : "Level (optional)"}
      <Input value={level} maxLength={10000} onChange={event => setLevel(event.target.value)} placeholder="Type any level" disabled={saving} />
    </label>
    {!lead && <div className="form-label"><label htmlFor="new-lead-status">Status</label>
      <NativeSelect id="new-lead-status" value={status} disabled={saving} onChange={event => {
        if (isLeadStatus(event.target.value)) setStatus(event.target.value);
      }}><StatusOptions /></NativeSelect>
    </div>}
    {fields.map(({ id, field: [label, value] }) => <div className="field-edit-row" key={id}>
      <label className="form-label">Field name
        <Input value={label} required onChange={event => changeField(id, 0, event.target.value)} disabled={saving} ref={input => {
          if (input && nextFieldFocus.current === id) {
            nextFieldFocus.current = null;
            input.focus();
          }
        }} />
      </label>
      <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove ${label || "field"}`} title={`Remove ${label || "field"}`} disabled={saving}
        onClick={() => setFields(current => current.filter(item => item.id !== id))}><XmarkIcon aria-hidden="true" /></Button>
      <label className="form-label">Value
        <Textarea rows={1} value={value} onChange={event => changeField(id, 1, event.target.value)} disabled={saving} />
      </label>
    </div>)}
    <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => {
      const id = nextId.current++;
      nextFieldFocus.current = id;
      setFields(current => [...current, { id, field: ["", ""] }]);
    }}><PlusIcon aria-hidden="true" /> Add field</Button>
    {!lead && <div className="form-label">
      <label htmlFor="new-lead-set">Lead set</label>
      <NativeSelect id="new-lead-set" value={leadSet} disabled={saving} onChange={event => {
        if (isLeadSet(event.target.value)) setLeadSet(event.target.value);
      }}><LeadSetOptions /></NativeSelect>
    </div>}
    {error && <p className="inline-error" role="alert">{error}</p>}
    <div className="form-actions">
      <Button type="button" variant="ghost" disabled={saving} onClick={close}>Cancel</Button>
      <Button type="submit" disabled={saving}>{saving ? "Saving…" : lead ? "Save lead" : "Add lead"}</Button>
    </div>
  </form>;

  if (lead) return form;

  return <Dialog open onOpenChange={open => { if (!open && !saving) close(); }}>
    <DialogContent className="app-dialog add-lead-dialog" initialFocus={nameInput}>
      <DialogHeader>
        <DialogTitle>Add lead</DialogTitle>
        <DialogDescription>Enter a name and add any details you want to track.</DialogDescription>
      </DialogHeader>
      {form}
    </DialogContent>
  </Dialog>;
}
