"use client";

import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials, LEAD_SETS, LEAD_STATUSES, type LeadSet, type LeadStatus } from "@/lib/leads";

export async function crmRequest<T>(path = "", init?: RequestInit): Promise<T> {
  const response = await fetch("/api/crm" + path, { cache: "no-store", ...init });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "The CRM could not finish this request. Try again.");
  return data as T;
}

export function mutate<T>(body: object) {
  return crmRequest<T>("", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

export function message(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

export function AvatarMark({ name, large = false }: { name: string; large?: boolean }) {
  const shade = Array.from(name).reduce((total, letter) => total + letter.codePointAt(0)!, 0) % 6;
  return <Avatar aria-hidden="true" className="lead-avatar" data-large={large} data-shade={shade}><AvatarFallback>{initials(name)}</AvatarFallback></Avatar>;
}

export function LevelBadge({ level }: { level: string }) {
  const value = level.trim().toLowerCase();
  const variants: Record<string, BadgeProps["variant"]> = {
    replied: "success-light", interested: "success-light", "follow-up": "warning-light", "follow up": "warning-light",
    researching: "outline", contacted: "outline",
  };
  return <Badge variant={variants[value] ?? "secondary"} size="lg" data-level={value} className="level-badge" title={level || "No level"}>
    <i aria-hidden="true" /> <span>{level || "No level"}</span>
  </Badge>;
}

export function StatusBadge({ status }: { status: LeadStatus }) {
  const variants: Record<LeadStatus, BadgeProps["variant"]> = {
    not_set: "secondary", new: "outline", message_sent: "outline", in_talks: "outline",
    converted: "success-light", lost: "destructive-light",
  };
  return <Badge variant={variants[status]} size="lg" className="status-badge" data-status={status}>
    <i aria-hidden="true" /> <span>{LEAD_STATUSES[status]}</span>
  </Badge>;
}

export function StatusOptions() {
  return Object.entries(LEAD_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>);
}

export function LeadSetOptions({ exclude }: { exclude?: LeadSet }) {
  return Object.entries(LEAD_SETS).filter(([value]) => value !== exclude)
    .map(([value, label]) => <option key={value} value={value}>{label}</option>);
}

export const numberText = (value: number) => value.toLocaleString("en");
