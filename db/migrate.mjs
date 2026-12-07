import nextEnv from "@next/env";
import { readdir, readFile } from "node:fs/promises";
import { openDatabase } from "../lib/db-client.mjs";

const directory = new URL("./migrations/", import.meta.url);
const files = (await readdir(directory)).filter(name => name.endsWith(".sql")).sort();
const migrations = await Promise.all(files.map(async file => ({
  file, sql: await readFile(new URL(file, directory), "utf8"),
})));

nextEnv.loadEnvConfig(process.cwd(), process.argv.includes("--development"));
const client = openDatabase();
try {
  const transaction = await client.transaction("write");
  try {
    await transaction.execute("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
    const applied = new Set((await transaction.execute("SELECT name FROM schema_migrations")).rows.map(row => row.name));
    const pending = migrations.filter(({ file }) => !applied.has(file));
    for (const { file, sql } of pending) {
      await transaction.executeMultiple(sql);
      await transaction.execute({ sql: "INSERT INTO schema_migrations VALUES (?, ?)", args: [file, new Date().toISOString()] });
    }
    await transaction.commit();
    console.log(pending.length ? `Applied migrations: ${pending.map(({ file }) => file).join(", ")}` : "Database is up to date.");
  } finally {
    transaction.close();
  }
} finally {
  client.close();
}
