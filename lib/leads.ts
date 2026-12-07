export type Field = [name: string, value: string];
export const LEAD_SETS = {
  raw: "Raw leads",
  working: "Working set",
  completed: "Completed",
  unqualified: "Unqualified",
} as const;

export type LeadSet = keyof typeof LEAD_SETS;
export type Scope = "all" | LeadSet;

export function isLeadSet(value: unknown): value is LeadSet {
  return typeof value === "string" && Object.hasOwn(LEAD_SETS, value);
}

export const LEAD_STATUSES = {
  not_set: "Not set",
  new: "New",
  message_sent: "Message sent",
  in_talks: "In talks",
  converted: "Converted",
  lost: "Lost",
} as const;

export type LeadStatus = keyof typeof LEAD_STATUSES;

export function isLeadStatus(value: unknown): value is LeadStatus {
  return typeof value === "string" && Object.hasOwn(LEAD_STATUSES, value);
}

export function readLeadStatus(value: string): LeadStatus | undefined {
  const key = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (isLeadStatus(key)) return key;
  const aliases: Partial<Record<string, LeadStatus>> = {
    contacted: "message_sent", sent_messages: "message_sent", messages_sent: "message_sent",
    in_talk: "in_talks", in_conversation: "in_talks", replied: "in_talks",
    won: "converted", closed_won: "converted", closed_lost: "lost",
  };
  return Object.hasOwn(aliases, key) ? aliases[key] : undefined;
}

export interface Lead {
  id: number;
  name: string;
  website: string;
  contact: string;
  level: string;
  status: LeadStatus;
  leadSet: LeadSet;
  working: boolean;
  updatedAt: string;
}

export interface Activity {
  id: number;
  date: string;
  body: string;
}

export interface LeadDetail extends Lead {
  fields: Field[];
  source: string;
  activity: Activity[];
}

export interface Suggestion {
  title: string;
  body: string;
  when: string;
}

export interface LeadList {
  items: Lead[];
  counts: Record<Scope, number>;
  total: number;
  page: number;
  levels: string[];
}

export const PAGE_SIZES = [10, 25, 50, 100];
export const MAX_IMPORT_BYTES = 25 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 50_000;

export const DEFAULT_SUGGESTIONS: Suggestion[] = [
  { title: "Find one specific opportunity", body: "Review {store}'s storefront. Note one concrete observation and why it could matter to their team.", when: "research, new, unassigned" },
  { title: "Prepare a first introduction", body: "Hi {contact}, I noticed [specific observation] at {store}. I had an idea for [relevant outcome]. Would you be open to a short note on it?", when: "research, new, unassigned, ready" },
  { title: "Follow up with a reason", body: "Hi {contact}, I wanted to share one more thought about [your observation]. Would [small next step] be useful for {store}?", when: "contacted, reached out, follow-up, follow up, sent" },
  { title: "Clarify the next step", body: "Thanks for getting back to me, {contact}. What would you most like to improve at {store}? I can share a specific idea once I understand what matters most.", when: "replied, reply, interested, conversation" },
  { title: "Record the next action", body: "Write down one concrete next action for {store} and the date you want to revisit it.", when: "" },
];

function fieldValue(fields: Field[], aliases: string[]) {
  const key = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const alias of aliases) {
    const match = fields.find(([name, value]) => key(name) === alias && value.trim());
    if (match) return match[1].trim();
  }
  return "";
}

export function identify(fields: Field[]) {
  const website = fieldValue(fields, ["website", "websiteurl", "storeurl", "shopurl", "shopifyurl", "myshopifydomain", "shopdomain", "domain", "url", "link"]);
  const contact = fieldValue(fields, ["contact", "contactname", "fullname", "founder", "owner", "email", "contactemail", "emailaddress"]);
  const name = fieldValue(fields, ["storename", "shopname", "companyname", "company", "organization", "organisation", "brandname", "brand", "store", "shop", "leadname", "name", "title"])
    || website || contact || fields.find(([, value]) => value.trim())?.[1].trim() || "";
  const status = readLeadStatus(fieldValue(fields, ["leadstatus", "outreachstatus", "status"]));
  const level = fieldValue(fields, ["level", "leadlevel", "stage", "outreachstage"]) || (status ? "" : fieldValue(fields, ["status"]));
  return { name, website, contact, level, status: status ?? "not_set" };
}

export function initials(name: string) {
  return name.split(/[\s.-]+/u).filter(Boolean).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase() || "?";
}

export function localDate() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value => String(value).padStart(2, "0")).join("-");
}

export function displayDate(date: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(date.length === 10 ? date + "T00:00:00Z" : date));
}

export function websiteLink(value: string) {
  if (!value) return "";
  try {
    const url = new URL(value.includes("://") ? value : "https://" + value);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") ? url.href : "";
  } catch {
    return "";
  }
}

export function matchesSuggestion(suggestion: Suggestion, lead: LeadDetail) {
  const level = (lead.level || "unassigned").toLowerCase();
  const latest = lead.activity[0]?.body.toLowerCase() ?? "";
  const terms = suggestion.when.toLowerCase().split(",").map(term => term.trim()).filter(Boolean);
  return terms.some(term => level.includes(term) || latest.includes(term)) || terms.length === 0;
}

export function fillSuggestion(body: string, lead: LeadDetail) {
  return body.replace(/\{(store|contact|website)\}/g, (_, key: "store" | "contact" | "website") => ({
    store: lead.name || "your store",
    contact: lead.contact.includes("@") ? "there" : lead.contact || "there",
    website: lead.website || "[website]",
  })[key]);
}
