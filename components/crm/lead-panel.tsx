"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowUpRightIcon, ClockIcon, CopyIcon, EditPencilIcon, LightBulbIcon, PlusIcon, XmarkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { displayDate, fillSuggestion, isLeadStatus, LEAD_SETS, LEAD_STATUSES, localDate, matchesSuggestion, websiteLink, type LeadDetail, type LeadSet, type LeadStatus, type Suggestion } from "@/lib/leads";
import { LeadForm } from "./lead-form";
import { MoveLeads } from "./move-leads";
import { AvatarMark, LevelBadge, message, mutate, StatusBadge, StatusOptions } from "./shared";

export function LeadPanel({ lead, suggestions, demo, busy, close, move, copyStatus, update }: {
  lead: LeadDetail; suggestions: Suggestion[]; demo: boolean; busy: boolean;
  close: () => void; move: (destination: LeadSet) => Promise<void>; copyStatus: (message: string) => void; update: (lead: LeadDetail) => void;
}) {
  const [tab, setTab] = useState<"activity" | "fields">("activity");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [date, setDate] = useState(localDate);
  const [pending, setPending] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<LeadStatus | null>(null);
  const [error, setError] = useState("");
  const key = useRef("");
  const note = useRef<HTMLTextAreaElement>(null);
  const website = websiteLink(lead.website);
  const matching = suggestions.filter(item => matchesSuggestion(item, lead)).sort((a, b) => Number(Boolean(b.when)) - Number(Boolean(a.when)));

  function setNote(value: string) {
    setDraft(value);
    key.current = "";
  }

  async function saveStatus(status: LeadStatus) {
    setPendingStatus(status);
    setError("");
    try {
      update(await mutate<LeadDetail>({ action: "status", id: lead.id, status }));
      copyStatus(`Status changed to ${LEAD_STATUSES[status]}.`);
    } catch (error) {
      setError(message(error));
    } finally {
      setPendingStatus(null);
    }
  }

  async function saveActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) return;
    setPending(true);
    setError("");
    key.current ||= crypto.randomUUID();
    try {
      const saved = await mutate<LeadDetail>({ action: "activity", id: lead.id, date, body: draft, key: key.current });
      update(saved);
      setNote("");
      copyStatus("Activity added.");
    } catch (error) {
      setError(message(error));
    } finally {
      setPending(false);
    }
  }

  async function copy(value: string) {
    setError("");
    try {
      await navigator.clipboard.writeText(value);
      copyStatus("Suggestion copied.");
    } catch {
      setError("Clipboard access is unavailable. You can select and copy the suggestion text.");
    }
  }

  return <Card className="lead-panel">
    <div className="record-header">
      <AvatarMark name={lead.name} large />
      <div className="record-heading">
        <h2 title={lead.name}>{lead.name}</h2>
        {website ? <a className="record-site" href={website} target="_blank" rel="noreferrer"><span>{lead.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span><ArrowUpRightIcon aria-hidden="true" /></a>
          : <p className="record-site">{lead.website || lead.contact || "Lead record"}</p>}
      </div>
      <Button variant="ghost" size="icon" className="desktop-close" aria-label="Close lead" title="Close lead" onClick={close}><XmarkIcon aria-hidden="true" /></Button>
    </div>
    <div className="record-state">
      <LevelBadge level={lead.level} />
      <span className="set-label" data-lead-set={lead.leadSet}><i aria-hidden="true" />{LEAD_SETS[lead.leadSet]}</span>
      {!demo && <MoveLeads key={lead.leadSet} from={lead.leadSet} busy={busy} disabled={pendingStatus !== null || pending || editing} move={move} />}
    </div>
    <div className="record-status form-label">
      {demo ? <><span>Status</span><StatusBadge status={lead.status} /></> : <>
        <label htmlFor="record-status">Status</label>
        <NativeSelect id="record-status" value={pendingStatus ?? lead.status} aria-busy={pendingStatus !== null}
          disabled={pendingStatus !== null || pending || busy || editing}
          onChange={event => { if (isLeadStatus(event.target.value)) void saveStatus(event.target.value); }}>
          <StatusOptions />
        </NativeSelect>
      </>}
    </div>
    <Tabs value={tab} onValueChange={value => { setTab(value === "fields" ? "fields" : "activity"); setEditing(false); }}>
      <TabsList className="record-tabs" aria-label="Lead sections">
        <TabsTrigger value="activity">Activity</TabsTrigger>
        <TabsTrigger value="fields">Lead fields <small>{lead.fields.length}</small></TabsTrigger>
      </TabsList>
      <TabsContent value="fields" className="record-tab-content">
      {editing ? <LeadForm lead={lead} close={() => setEditing(false)} saved={next => { update(next); setEditing(false); copyStatus("Lead fields saved."); }} />
      : <section className="record-section field-section" aria-label="Lead fields">
        <div className="record-section-title"><h3>Lead fields</h3>
          {!demo && <Button variant="outline" size="sm" disabled={pendingStatus !== null} onClick={() => setEditing(true)}><EditPencilIcon aria-hidden="true" /> Edit fields</Button>}
        </div>
        <dl>
          <div><dt>Level</dt><dd>{lead.level || "—"}</dd></div>
          {lead.source && <div><dt>Imported from</dt><dd>{lead.source}</dd></div>}
          {lead.fields.map(([name, value], index) => <div key={index}><dt>{name}</dt><dd>{value || "—"}</dd></div>)}
        </dl>
      </section>}
      </TabsContent>
      <TabsContent value="activity" className="record-tab-content">
      <section className="record-section activity-section" aria-label="Activity">
        <div className="record-section-title"><h3><ClockIcon aria-hidden="true" /> Activity</h3>
          {!demo && <Button variant="ghost" size="sm" disabled={pendingStatus !== null} onClick={() => { setTab("fields"); setEditing(true); }}><EditPencilIcon aria-hidden="true" /> Edit lead</Button>}
        </div>
        {!demo && <form className="activity-form" onSubmit={saveActivity}>
          <label className="form-label">Activity note<Textarea ref={note} value={draft} disabled={pending} maxLength={50000} onChange={event => setNote(event.target.value)} rows={2} placeholder="What did you do or learn?" /></label>
          <div className="activity-controls">
            <label className="form-label">Date<Input type="date" value={date} disabled={pending} onChange={event => { setDate(event.target.value); key.current = ""; }} required /></label>
            <Button type="submit" size="sm" disabled={pending || pendingStatus !== null || !draft.trim()}><PlusIcon aria-hidden="true" /> {pending ? "Saving…" : "Add activity"}</Button>
          </div>
        </form>}
        {lead.activity.length ? <ol className="timeline">
          {lead.activity.map(item => <li key={item.id}><span className="timeline-point" /><div><time dateTime={item.date}>{displayDate(item.date)}</time><p>{item.body}</p></div></li>)}
        </ol> : <p className="muted-text">No activity yet.</p>}
      </section>
      <section className="record-section suggestions-section" aria-label="Suggested next steps">
        <div className="record-section-title"><h3><LightBulbIcon aria-hidden="true" /> Suggested next steps</h3></div>
        {(matching.length ? matching : suggestions).map((suggestion, index) => {
          const body = fillSuggestion(suggestion.body, lead);
          return <div className="suggestion" key={index}>
            <div className="suggestion-title"><strong>{suggestion.title}</strong><Button variant="ghost" size="icon-sm" title="Copy suggestion" aria-label={`Copy ${suggestion.title}`} onClick={() => void copy(body)}><CopyIcon aria-hidden="true" /></Button></div>
            <p>{body}</p>
            {!demo && <Button variant="ghost" size="sm" disabled={pending} onClick={() => { setNote(draft ? draft + "\n\n" + body : body); note.current?.focus(); }}>Use as note</Button>}
          </div>;
        })}
        {!suggestions.length && <p className="muted-text">Add prompts in the suggestion library.</p>}
      </section>
      </TabsContent>
    </Tabs>
    {error && <p className="inline-error detail-error" role="alert">{error}</p>}
  </Card>;
}
