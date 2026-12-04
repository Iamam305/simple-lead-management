import Papa from "papaparse";
import { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, type Field } from "@/lib/leads";

export function parseCsv(input: string) {
  if (Buffer.byteLength(input, "utf8") > MAX_IMPORT_BYTES) throw new Error("Choose a CSV smaller than 25 MB.");
  const { data, errors } = Papa.parse<string[]>(input.replace(/^\uFEFF/, ""), { skipEmptyLines: "greedy" });
  const syntaxError = errors.find(error => error.code !== "UndetectableDelimiter");
  if (syntaxError) throw new Error(`CSV row ${(syntaxError.row ?? 0) + 1}: ${syntaxError.message}`);
  const [header, ...rows] = data;
  if (!header?.length || !rows.length) throw new Error("Include a header row and at least one lead.");
  if (rows.length > MAX_IMPORT_ROWS) throw new Error("Import up to 50,000 leads at a time.");
  const width = rows.reduce((max, row) => Math.max(max, row.length), header.length);
  const used = new Set<string>();
  const headers = Array.from({ length: width }, (_, index) => {
    const base = header[index]?.trim() || `Column ${index + 1}`;
    let name = base;
    for (let suffix = 2; used.has(name); suffix += 1) name = `${base} (${suffix})`;
    used.add(name);
    return name;
  });
  return { headers, rows };
}

export function csvFields(headers: string[], row: string[]): Field[] {
  return headers.map((name, index) => [name, row[index] ?? ""]);
}
