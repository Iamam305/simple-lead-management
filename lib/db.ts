import type { Client, InStatement, Row } from "@libsql/client";
import { createHash } from "node:crypto";
import { isDemo, openDatabase } from "@/lib/db-client.mjs";
import { csvFields, parseCsv } from "@/lib/csv";
import { demoActivity, demoRows } from "@/lib/demo";
import { DEFAULT_SUGGESTIONS, identify, readLeadStatus, type Activity, type Field, type Lead, type LeadDetail, type LeadList, type LeadSet, type LeadStatus, type Scope, type Suggestion } from "@/lib/leads";

export const demo = isDemo();

let clientPromise: Promise<Client> | undefined;

export function db() {
  clientPromise ??= connect().catch(error => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}

async function connect() {
  const client = openDatabase();
  try {
    if (demo) await seedDemo(client);
    return client;
  } catch (error) {
    client.close();
    throw error;
  }
}

function searchable(name: string, fields: Field[]) {
  return [name, ...fields.flat()].join("\n").toLowerCase();
}

function resultLead(row: Row): Lead {
  return {
    id: Number(row.id), name: String(row.name) || `Lead #${row.id}`,
    website: String(row.website), contact: String(row.contact), level: String(row.level),
    status: row.status as LeadStatus,
    leadSet: row.lead_set as LeadSet,
    working: row.lead_set === "working", updatedAt: String(row.updated_at),
  };
}

export async function listLeads({ scope = "all", search = "", level = "", status, page = 1, size = 10 }: {
  scope?: Scope; search?: string; level?: string; status?: LeadStatus; page?: number; size?: number;
} = {}): Promise<LeadList> {
  const client = await db();
  const where = ["1 = 1"];
  const args: (string | number)[] = [];
  if (scope !== "all") {
    where.push("lead_set = ?");
    args.push(scope);
  }
  if (search.trim()) {
    where.push("instr(search_text || char(10) || lower(level), ?) > 0");
    args.push(search.trim().toLowerCase());
  }
  if (level) {
    where.push("level = ?");
    args.push(level);
  }
  if (status) {
    where.push("status = ?");
    args.push(status);
  }
  const filter = where.join(" AND ");
  const [count, totals, distinct] = await client.batch([
    { sql: `SELECT count(*) AS total FROM leads WHERE ${filter}`, args },
    "SELECT lead_set, count(*) AS total FROM leads GROUP BY lead_set",
    "SELECT DISTINCT level FROM leads WHERE level <> '' ORDER BY level COLLATE NOCASE",
  ], "read");
  const total = Number(count.rows[0].total);
  const safePage = Math.min(page, Math.max(1, Math.ceil(total / size)));
  const rows = await client.execute({
    sql: `SELECT id, name, website, contact, level, status, lead_set, updated_at FROM leads WHERE ${filter}
      ORDER BY updated_at DESC, id ASC LIMIT ? OFFSET ?`,
    args: [...args, size, (safePage - 1) * size],
  });
  const counts: Record<Scope, number> = { all: 0, raw: 0, working: 0, completed: 0, unqualified: 0 };
  for (const row of totals.rows) {
    const amount = Number(row.total);
    counts[row.lead_set as LeadSet] = amount;
    counts.all += amount;
  }
  return { items: rows.rows.map(resultLead), total, page: safePage, levels: distinct.rows.map(row => String(row.level)), counts };
}

export async function getLead(id: number): Promise<LeadDetail | null> {
  const client = await db();
  const [record, activity] = await client.batch([
    { sql: "SELECT leads.*, imports.source FROM leads LEFT JOIN imports ON imports.id = leads.import_id WHERE leads.id = ?", args: [id] },
    { sql: "SELECT id, date, body FROM activity WHERE lead_id = ? ORDER BY date DESC, id DESC", args: [id] },
  ], "read");
  const row = record.rows[0];
  if (!row) return null;
  return { ...resultLead(row), fields: JSON.parse(String(row.fields)) as Field[], source: String(row.source ?? ""), activity: activity.rows.map(({ id, date, body }): Activity => ({ id: Number(id), date: String(date), body: String(body) })) };
}

export async function importLeads(csv: string, source: string, id: string, { headers, rows } = parseCsv(csv)) {
  const digest = createHash("sha256").update(csv).digest("hex");
  const client = await db();
  const time = new Date().toISOString();
  const transaction = await client.transaction("write");
  try {
    const previous = (await transaction.execute({ sql: "SELECT digest, row_count FROM imports WHERE id = ?", args: [id] })).rows[0];
    if (previous) {
      if (previous.digest !== digest) throw new Error("This import changed before it finished. Preview it again.");
      await transaction.commit();
      return Number(previous.row_count);
    }
    await transaction.execute({ sql: "INSERT INTO imports VALUES (?, ?, ?, ?)", args: [id, source, digest, rows.length] });
    for (let start = 0; start < rows.length;) {
      const block: string[] = [];
      let bytes = 0;
      do {
        const fields = csvFields(headers, rows[start++]);
        const { name, website, contact, level, status } = identify(fields);
        const row = JSON.stringify([name, website, contact, level, JSON.stringify(fields), searchable(name, fields), status]);
        bytes += Buffer.byteLength(row);
        block.push(row);
      } while (start < rows.length && block.length < 250 && bytes < 350_000);
      await transaction.execute({
        sql: `INSERT INTO leads (import_id, name, website, contact, level, fields, search_text, status, updated_at)
          SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'),
            json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]'), json_extract(value, '$[6]'), ?
          FROM json_each(?)`,
        args: [id, time, "[" + block.join(",") + "]"],
      });
    }
    await transaction.commit();
    return rows.length;
  } finally {
    transaction.close();
  }
}

export async function setLeadSet(ids: number[], leadSet: LeadSet) {
  const client = await db();
  const changed = await client.execute({
    sql: "UPDATE leads SET lead_set = ?, working = ? WHERE id IN (SELECT value FROM json_each(?)) AND lead_set <> ?",
    args: [leadSet, Number(leadSet === "working"), JSON.stringify(ids), leadSet],
  });
  return changed.rowsAffected;
}

export async function setLeadStatus(id: number, status: LeadStatus) {
  const client = await db();
  await client.execute({
    sql: "UPDATE leads SET status = ?, updated_at = ? WHERE id = ? AND status <> ?",
    args: [status, new Date().toISOString(), id, status],
  });
}

export async function saveLead(id: number, name: string, level: string, fields: Field[]) {
  const client = await db();
  const result = await client.execute({
    sql: "UPDATE leads SET name = ?, website = ?, contact = ?, level = ?, fields = ?, search_text = ?, updated_at = ? WHERE id = ?",
    args: [...leadValues(name, level, fields), id],
  });
  return result.rowsAffected > 0;
}

function leadValues(name: string, level: string, fields: Field[]) {
  const display = identify(fields);
  const displayName = name || display.name;
  return [displayName, display.website, display.contact, level, JSON.stringify(fields), searchable(displayName, fields), new Date().toISOString()];
}

export async function createLead(name: string, level: string, fields: Field[], leadSet: LeadSet, requestId: string, status: LeadStatus) {
  const client = await db();
  const transaction = await client.transaction("write");
  let id: number;
  try {
    const previous = await transaction.execute({ sql: "SELECT lead_id FROM manual_lead_requests WHERE request_id = ?", args: [requestId] });
    if (previous.rows[0]) {
      id = Number(previous.rows[0].lead_id);
    } else {
      const inserted = await transaction.execute({
        sql: "INSERT INTO leads (name, website, contact, level, fields, search_text, updated_at, working, status, lead_set) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
        args: [...leadValues(name, level, fields), Number(leadSet === "working"), status, leadSet],
      });
      id = Number(inserted.rows[0].id);
      await transaction.execute({ sql: "INSERT INTO manual_lead_requests VALUES (?, ?)", args: [requestId, id] });
    }
    await transaction.commit();
  } finally {
    transaction.close();
  }
  return getLead(id);
}

export async function addActivity(id: number, date: string, body: string, requestId: string) {
  const client = await db();
  await client.batch([
    { sql: "INSERT OR IGNORE INTO activity (lead_id, date, body, request_id) SELECT id, ?, ?, ? FROM leads WHERE id = ?", args: [date, body, requestId, id] },
    { sql: "UPDATE leads SET updated_at = ? WHERE id = ? AND changes() > 0", args: [new Date().toISOString(), id] },
  ], "write");
}

export async function getSuggestions(): Promise<Suggestion[]> {
  const client = await db();
  const result = await client.execute("SELECT value FROM settings WHERE key = 'suggestions'");
  return result.rows[0] ? JSON.parse(String(result.rows[0].value)) : DEFAULT_SUGGESTIONS;
}

export async function saveSuggestions(suggestions: Suggestion[]) {
  const client = await db();
  await client.execute({
    sql: "INSERT INTO settings (key, value) VALUES ('suggestions', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    args: [JSON.stringify(suggestions)],
  });
}

async function seedDemo(client: Client) {
  if ((await client.execute("SELECT 1 FROM imports WHERE id = 'sample'")).rows.length) return;
  await client.batch([
    "INSERT OR IGNORE INTO imports VALUES ('sample', 'shopify-outreach-sample.csv', '', 16)",
    ...demoRows.map(({ fields, level, working, updatedAt }, index): InStatement => {
      const { name, website, contact } = identify(fields);
      return {
        sql: "INSERT OR IGNORE INTO leads (id, import_id, name, website, contact, level, working, fields, search_text, updated_at, status, lead_set) VALUES (?, 'sample', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        args: [index + 1, name, website, contact, level, Number(working), JSON.stringify(fields), searchable(name, fields), updatedAt, readLeadStatus(level) ?? "not_set", working ? "working" : "raw"],
      };
    }),
    ...demoActivity.map(({ date, body }, index): InStatement => ({
      sql: "INSERT OR IGNORE INTO activity (lead_id, date, body, request_id) VALUES (1, ?, ?, ?)",
      args: [date, body, `sample-${index}`],
    })),
  ], "write");
}
