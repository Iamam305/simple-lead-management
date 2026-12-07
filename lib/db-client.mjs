import { createClient } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function isDemo() {
  return process.env.CRM_DEMO === "1";
}

export function openDatabase() {
  const demo = isDemo();
  const url = demo ? "" : process.env.TURSO_DATABASE_URL;
  const file = demo ? ".data/demo.sqlite" : process.env.CRM_DATABASE_FILE || ".data/fieldwork.sqlite";
  if (!url) mkdirSync(dirname(file), { recursive: true });
  if (url && !process.env.TURSO_AUTH_TOKEN) throw new Error("Set TURSO_AUTH_TOKEN for the hosted database.");
  return createClient({ url: url || `file:${file}`, authToken: url ? process.env.TURSO_AUTH_TOKEN : undefined });
}
