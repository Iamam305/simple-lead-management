"use client";

import { useRef, useState, type FormEvent } from "react";
import { PlusIcon, XmarkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Suggestion } from "@/lib/leads";
import { message, mutate } from "./shared";

export function SuggestionLibrary({ demo, suggestions, close, saved }: {
  demo: boolean; suggestions: Suggestion[]; close: () => void; saved: (suggestions: Suggestion[]) => void;
}) {
  const [entries, setEntries] = useState(() => suggestions.map((item, id) => ({ item, id })));
  const nextId = useRef(suggestions.length);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(id: number, field: keyof Suggestion, value: string) {
    setEntries(current => current.map(entry => entry.id === id ? { ...entry, item: { ...entry.item, [field]: value } } : entry));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      saved(await mutate<Suggestion[]>({ action: "suggestions", items: entries.map(entry => entry.item) }));
    } catch (error) {
      setError(message(error));
    } finally {
      setSaving(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !saving) close(); }}>
    <DialogContent className="app-dialog library-dialog">
      <DialogHeader>
        <DialogTitle>Suggestion library</DialogTitle>
        <DialogDescription>Write reusable prompts for your leads. Add comma-separated keywords to match a level or the latest note.</DialogDescription>
      </DialogHeader>
      <form className="library-form" onSubmit={submit}>
        {!demo && <p className="muted-text">Leave keywords blank for every lead. Use {"{store}, {contact}, or {website}"} to fill in lead details.</p>}
        <div className="library-entries">
          {entries.map(({ id, item }) => <div className="library-entry" key={id}>
            <div className="suggestion-title">
              <label className="form-label">Title<Input value={item.title} maxLength={300} required readOnly={demo} disabled={saving} onChange={event => update(id, "title", event.target.value)} /></label>
              {!demo && <Button variant="ghost" size="icon-sm" aria-label={`Remove ${item.title || "suggestion"}`} disabled={saving} onClick={() => setEntries(current => current.filter(entry => entry.id !== id))}><XmarkIcon aria-hidden="true" /></Button>}
            </div>
            <label className="form-label">Suggestion<Textarea value={item.body} maxLength={10000} rows={3} required readOnly={demo} disabled={saving} onChange={event => update(id, "body", event.target.value)} /></label>
            <label className="form-label">Keywords <Input value={item.when} maxLength={1000} readOnly={demo} disabled={saving} onChange={event => update(id, "when", event.target.value)} placeholder="Optional" /></label>
          </div>)}
        </div>
        {!demo && <Button variant="outline" size="sm" disabled={saving || entries.length >= 100} onClick={() => { const id = nextId.current++; setEntries(current => [...current, { id, item: { title: "", body: "", when: "" } }]); }}><PlusIcon aria-hidden="true" /> Add suggestion</Button>}
        {error && <p className="inline-error" role="alert">{error}</p>}
        <DialogFooter><Button variant="outline" disabled={saving} onClick={close}>{demo ? "Close library" : "Cancel"}</Button>
          {!demo && <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save suggestions"}</Button>}
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
