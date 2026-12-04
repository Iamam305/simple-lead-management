"use client";

import { useRef, useState } from "react";
import { UploadIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { MAX_IMPORT_BYTES } from "@/lib/leads";
import { crmRequest, message, numberText } from "./shared";

type Preview = { headers: string[]; rows: string[][]; total: number };

export function ImportDialog({ demo, close, imported }: { demo: boolean; close: () => void; imported: (count: number) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const importKey = useRef("");
  const source = file?.name || "Pasted CSV";

  async function submit() {
    setPending(true);
    setError("");
    try {
      if (file && file.size > MAX_IMPORT_BYTES) throw new Error("Choose a CSV smaller than 25 megabytes.");
      const params = new URLSearchParams({ import: preview ? "commit" : "preview", source, key: importKey.current });
      const data = await crmRequest<Preview & { count: number }>("?" + params, {
        method: "POST", headers: { "Content-Type": "text/csv; charset=utf-8" }, body: file ?? csv,
      });
      if (preview) {
        imported(data.count);
      } else {
        setPreview(data);
        importKey.current = crypto.randomUUID();
      }
    } catch (error) {
      setError(message(error));
    } finally {
      setPending(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !pending) close(); }}>
    <DialogContent className="app-dialog import-dialog">
      <DialogHeader>
        <DialogTitle>{preview ? "Preview import" : "Import CSV"}</DialogTitle>
        <DialogDescription>{demo ? "The sample workspace is read-only." : preview
          ? `${numberText(preview.total)} ${preview.total === 1 ? "lead" : "leads"} · ${numberText(preview.headers.length)} ${preview.headers.length === 1 ? "column" : "columns"} · ${source}`
          : "Paste CSV data or upload a file. The first row becomes your field names."}</DialogDescription>
      </DialogHeader>
      {demo ? null : preview ? <div className="import-preview">
        <Table aria-label="CSV preview"><TableHeader><TableRow>{preview.headers.map(header => <TableHead key={header} scope="col">{header}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{preview.rows.map((row, index) => <TableRow key={index}>
            {preview.headers.map((header, col) => <TableCell key={header} title={row[col]}>{row[col] || "—"}</TableCell>)}
          </TableRow>)}</TableBody>
        </Table>
      </div> : <div className="import-inputs">
        <input ref={fileInput} type="file" className="sr-only" tabIndex={-1} accept=".csv,.tsv,text/csv,text/tab-separated-values,text/plain" aria-label="CSV file"
          onChange={event => { setFile(event.target.files?.[0] ?? null); setError(""); }} />
        <div className="upload-box">
          <UploadIcon aria-hidden="true" />
          <div><strong>{file ? file.name : "Upload a CSV file"}</strong><p>{file ? `${numberText(file.size)} bytes` : "Up to 25 megabytes and 50,000 rows"}</p></div>
          <Button variant="outline" size="sm" disabled={pending} onClick={() => fileInput.current?.click()}>{file ? "Change file" : "Choose file"}</Button>
          {file && <Button variant="ghost" size="sm" disabled={pending} onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ""; }}>Remove</Button>}
        </div>
        {!file && <label className="form-label">Or paste CSV
          <Textarea value={csv} onChange={event => { setCsv(event.target.value); setError(""); }} disabled={pending} rows={7}
            placeholder={"Store,Website,Contact,Level\nExample Store,example.com,Sam,Researching"} />
        </label>}
      </div>}
      {error && <p className="inline-error" role="alert">{error}</p>}
      <DialogFooter>
        <Button variant="outline" disabled={pending} onClick={preview ? () => { setPreview(null); setError(""); } : close}>{demo ? "Close preview" : preview ? "Back to CSV" : "Cancel"}</Button>
        {!demo && <Button disabled={pending || (!file && !csv.trim())} onClick={() => void submit()}>{pending ? preview ? "Importing…" : "Reading CSV…" : preview
          ? `Import ${numberText(preview.total)} ${preview.total === 1 ? "lead" : "leads"}` : "Preview import"}</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
