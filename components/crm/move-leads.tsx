import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { isLeadSet, type LeadSet } from "@/lib/leads";
import { LeadSetOptions } from "./shared";

export function MoveLeads({ from, busy, disabled, move }: {
  from?: LeadSet;
  busy: boolean;
  disabled?: boolean;
  move: (destination: LeadSet) => Promise<void>;
}) {
  const [destination, setDestination] = useState<LeadSet | "">(from === "raw" ? "working" : "");
  return <form className="lead-move" onSubmit={event => {
    event.preventDefault();
    if (destination && !busy && !disabled) void move(destination);
  }}>
    <NativeSelect aria-label="Move to" value={destination} disabled={busy || disabled} onChange={event => {
      const value = event.target.value;
      setDestination(isLeadSet(value) ? value : "");
    }}>
      <option value="">Move to…</option>
      <LeadSetOptions exclude={from} />
    </NativeSelect>
    <Button type="submit" size="sm" disabled={!destination || busy || disabled}>{busy ? "Moving…" : "Move"}</Button>
  </form>;
}
