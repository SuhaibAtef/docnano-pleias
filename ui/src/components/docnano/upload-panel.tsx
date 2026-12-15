"use client";

import { FileUp, X } from "lucide-react";
import { useState } from "react";
import { acceptedTypes, formatBytes, type OutputFormat, type Page } from "@/lib/docnano/parse-client";
import { DocumentPreview } from "@/components/docnano/document-preview";
import { cn } from "@/lib/utils";

type UploadPanelProps = {
  file: File | null;
  onFileChange: (file: File | null) => void;
  format: OutputFormat;
  onFormat: (format: OutputFormat) => void;
  forceOcr: boolean;
  onForceOcr: (force: boolean) => void;
  preferHandwriting: boolean;
  onPreferHandwriting: (prefer: boolean) => void;
  advancedLayout: boolean;
  onAdvancedLayout: (enabled: boolean) => void;
  previewUrl: string;
  previewStatus: string;
  layoutPage?: Page;
  onCancel: () => void;
  onParse: () => void;
  busy: boolean;
};

const formats: { value: OutputFormat; label: string }[] = [
  { value: "markdown", label: "Markdown" },
  { value: "json", label: "JSON" },
  { value: "text", label: "Text" },
];

const label = "font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground";

export function UploadPanel({ file, onFileChange, format, onFormat, forceOcr, onForceOcr, preferHandwriting, onPreferHandwriting, advancedLayout, onAdvancedLayout, previewUrl, previewStatus, layoutPage, onParse, onCancel, busy }: UploadPanelProps) {
  const [dragging, setDragging] = useState(false);

  return (
    <div className="rounded-md border border-rule bg-card p-4 md:p-5">
      <p className={label}>Document</p>
      {file ? (
        <div className="mt-2 flex items-start justify-between gap-3 rounded-sm border border-rule bg-background p-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium">{file.name}</p>
            <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">{formatBytes(file.size)}</p>
          </div>
          <button
            type="button"
            onClick={() => onFileChange(null)}
            aria-label="Remove selected file"
            className="rounded-sm p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            onFileChange(event.dataTransfer.files?.[0] ?? null);
          }}
          className={cn(
            "mt-2 rounded-sm border border-dashed p-6 text-center transition-colors",
            dragging ? "border-primary bg-accent/60" : "border-input bg-background",
          )}
        >
          <FileUp className="mx-auto size-5 text-primary" />
          <label className="mt-3 block cursor-pointer text-[13px] font-medium">
            <span className="text-primary underline underline-offset-4">Choose a file</span> or drop it here
            <input
              type="file"
              accept={acceptedTypes}
              className="sr-only"
              onChange={(event) => {
                onFileChange(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
          </label>
          <p className={cn(label, "mt-2 tracking-[0.1em]")}>PDF · PNG · JPEG · WEBP</p>
        </div>
      )}

      {previewStatus && <p role="status" className="mt-3 text-xs text-muted-foreground">{previewStatus}</p>}
      {previewUrl && (
        <DocumentPreview key={previewUrl} url={previewUrl} page={layoutPage} isPdf={/\.pdf$/i.test(file?.name ?? "")} />
      )}

      <p className={cn(label, "mt-5")}>Output format</p>
      <div className="mt-2 flex w-fit gap-1 rounded-sm border border-rule bg-secondary/60 p-1" role="group" aria-label="Output format">
        {formats.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={item.value === format}
            onClick={() => onFormat(item.value)}
            className={cn(
              "rounded-sm px-3 py-1.5 font-mono text-[11px] transition-colors",
              item.value === format ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/\.pdf$/i.test(file?.name ?? "") && (
        <label className="mt-5 flex items-center gap-2 text-[13px] text-muted-foreground">
          <input type="checkbox" checked={forceOcr} disabled={busy}
            onChange={event => onForceOcr(event.target.checked)} className="accent-[hsl(var(--primary))]" />
          Run OCR on every page
        </label>
      )}

      {file && (
        <label className="mt-3 flex items-center gap-2 text-[13px] text-muted-foreground">
          <input type="checkbox" checked={preferHandwriting} disabled={busy}
            onChange={event => onPreferHandwriting(event.target.checked)} className="accent-[hsl(var(--primary))]" />
          Prefer Latin handwriting for OCR
        </label>
      )}

      {file && (
        <div className="mt-3 space-y-1">
          <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <input type="checkbox" checked={advancedLayout} disabled={busy}
              onChange={event => onAdvancedLayout(event.target.checked)}
              aria-describedby="advanced-layout-help" className="accent-[hsl(var(--primary))]" />
            Advanced layout (PP-DocLayoutV4)
          </label>
          <p id="advanced-layout-help" className="pl-5 text-xs text-muted-foreground">
            Finds page regions. First use downloads 137 MB.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={onParse}
        disabled={!file || busy}
        className="mt-6 inline-flex w-full items-center justify-center rounded-md bg-primary px-3 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "Parsing…" : "Parse document"}
      </button>
      {busy && <button type="button" onClick={onCancel}
        className="mt-2 w-full rounded-md border border-rule px-3 py-2 text-sm hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Cancel</button>}
    </div>
  );
}
