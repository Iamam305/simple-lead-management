import { isAuthenticated } from "@/lib/auth";
import { addActivity, createLead, demo, getLead, importLeads, listLeads, saveLead, saveSuggestions, setLeadSet, setLeadStatus } from "@/lib/db";
import { parseCsv } from "@/lib/csv";
import { isLeadSet, isLeadStatus, MAX_IMPORT_BYTES, PAGE_SIZES } from "@/lib/leads";

export const runtime = "nodejs";
class InputError extends Error {}

function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
}

function positiveInteger(value: unknown) {
  const id = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : 0;
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function text(value: unknown, label: string, max: number) {
  if (!isText(value) || value.length > max) throw new InputError(`${label} must be up to ${max.toLocaleString("en")} characters.`);
  return value;
}

function requestKey(value: unknown) {
  if (!isText(value) || !/^[\w-]{16,80}$/.test(value)) throw new InputError("Start the action again and retry.");
  return value;
}

async function bodyText(request: Request, limit: number) {
  const expectedLength = Number(request.headers.get("content-length"));
  if (expectedLength > limit) throw new InputError("This upload is too large.");
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      if (expectedLength && bytes !== expectedLength) throw new InputError("The upload was incomplete. Try again.");
      return body + decoder.decode();
    }
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new InputError("This upload is too large.");
    }
    body += decoder.decode(value, { stream: true });
  }
}

function failure(error: unknown) {
  if (error instanceof InputError || error instanceof SyntaxError) return json({ error: error.message }, 400);
  console.error("CRM request failed", error);
  return json({ error: "The database could not complete this request. Try again." }, 500);
}

export async function GET(request: Request) {
  try {
    if (!(await isAuthenticated())) return json({ error: "Sign in to open the CRM." }, 401);
    const params = new URL(request.url).searchParams;
    if (params.has("lead")) {
      const lead = await getLead(positiveInteger(params.get("lead")));
      return lead ? json(lead) : json({ error: "This lead could not be found." }, 404);
    }
    const view = params.get("scope");
    const scope = isLeadSet(view) ? view : "all";
    const size = positiveInteger(params.get("size"));
    const statusParam = params.get("status");
    const status = isLeadStatus(statusParam) ? statusParam : undefined;
    if (statusParam && !status) throw new InputError("Choose a valid lead status.");
    return json(await listLeads({
      scope, search: text(params.get("q") ?? "", "Search", 500),
      level: text(params.get("level") ?? "", "Level", 10_000),
      status,
      page: positiveInteger(params.get("page")) || 1, size: PAGE_SIZES.includes(size) ? size : 10,
    }));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAuthenticated())) return json({ error: "Sign in to open the CRM." }, 401);
    if (demo) return json({ error: "The sample workspace is read-only." }, 403);
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    if (request.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== new URL(request.url).origin && new URL(origin).host !== host)) {
      return json({ error: "Open the CRM directly before saving changes." }, 403);
    }
    const params = new URL(request.url).searchParams;
    const mode = params.get("import");
    if (mode === "preview" || mode === "commit") {
      const csv = await bodyText(request, MAX_IMPORT_BYTES);
      let preview;
      try { preview = parseCsv(csv); } catch (error) {
        throw new InputError(error instanceof Error ? error.message : "Check the CSV format.");
      }
      if (mode === "preview") {
        return json({ headers: preview.headers, rows: preview.rows.slice(0, 3), total: preview.rows.length });
      }
      const source = text(params.get("source") ?? "Pasted CSV", "File name", 255).trim() || "Pasted CSV";
      return json({ count: await importLeads(csv, source, requestKey(params.get("key")), preview) });
    }
    const body = JSON.parse(await bodyText(request, 2 * MAX_IMPORT_BYTES)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") throw new InputError("Enter the details and try again.");
    const id = positiveInteger(body.id);
    switch (body.action) {
      case "status": {
        if (!id || !isLeadStatus(body.status)) throw new InputError("Choose a valid lead and status.");
        await setLeadStatus(id, body.status);
        const lead = await getLead(id);
        return lead ? json(lead) : json({ error: "This lead could not be found." }, 404);
      }
      case "move": {
        if (!Array.isArray(body.ids) || !body.ids.length || body.ids.length > 50_000 || !body.ids.every(positiveInteger)) {
          throw new InputError("Select leads to move.");
        }
        const leadSet = body.leadSet ?? (typeof body.working === "boolean" ? body.working ? "working" : "raw" : undefined);
        if (!isLeadSet(leadSet)) throw new InputError("Choose a lead destination.");
        return json({ count: await setLeadSet(body.ids.map(Number), leadSet) });
      }
      case "create-lead":
      case "lead": {
        if (!Array.isArray(body.fields) || !body.fields.every(field => Array.isArray(field) && field.length === 2 && field.every(isText) && field[0].trim())) {
          throw new InputError("Give each lead field a name.");
        }
        const name = text(body.name, "Display name", MAX_IMPORT_BYTES).trim();
        const level = text(body.level, "Level", 10_000).trim();
        if (body.action === "create-lead") {
          if (!name) throw new InputError("Enter a lead name.");
          const status = body.status ?? "new";
          if (!isLeadStatus(status)) throw new InputError("Choose a valid lead status.");
          const leadSet = body.leadSet ?? (body.working === true ? "working" : "raw");
          if (!isLeadSet(leadSet)) throw new InputError("Choose a lead destination.");
          const lead = await createLead(name, level, body.fields, leadSet, requestKey(body.key), status);
          return lead ? json(lead, 201) : json({ error: "The new lead could not be loaded. Try again." }, 500);
        }
        const saved = id && await saveLead(id, name, level, body.fields);
        return saved ? json(await getLead(id)) : json({ error: "This lead could not be found." }, 404);
      }
      case "activity": {
        const date = text(body.date, "Date", 10);
        const note = text(body.body, "Activity", 50_000).trim();
        const timestamp = Date.parse(date + "T00:00:00Z");
        if (!id || !note || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date) {
          throw new InputError("Enter a valid date and activity note.");
        }
        await addActivity(id, date, note, requestKey(body.key));
        const lead = await getLead(id);
        return lead ? json(lead) : json({ error: "This lead could not be found." }, 404);
      }
      case "suggestions": {
        if (!Array.isArray(body.items) || body.items.length > 100) throw new InputError("Save up to 100 suggestions.");
        const suggestions = body.items.map((item: Record<string, unknown> | null) => {
          if (!item) throw new InputError("Enter a title and suggestion text.");
          const title = text(item.title, "Title", 300).trim();
          const body = text(item.body, "Suggestion", 10_000).trim();
          const when = text(item.when, "Keywords", 1000).trim();
          if (!title || !body) throw new InputError("Enter a title and suggestion text.");
          return { title, body, when };
        });
        await saveSuggestions(suggestions);
        return json(suggestions);
      }
      default:
        throw new InputError("Choose an action and try again.");
    }
  } catch (error) {
    return failure(error);
  }
}
