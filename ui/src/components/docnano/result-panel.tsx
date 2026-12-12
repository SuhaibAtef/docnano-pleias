"use client";

import { AlertCircle, Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import { outputMime, resultFileName, type ParseResult } from "@/lib/docnano/parse-client";

type ResultPanelProps = {
  sourceName: string | null;
  result: ParseResult | null;
  error: string | null;
  busy: boolean;
};

const action =
  "inline-flex items-center gap-1.5 rounded-sm px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function ResultPanel({ sourceName, result, error, busy }: ResultPanelProps) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const fileName = result && sourceName ? resultFileName(sourceName, result.format) : "";

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
    window.setTimeout(() => setCopied("idle"), 1800);
  }

  function download() {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([result.text], { type: outputMime[result.format] }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="flex h-full min-h-[360px] flex-col overflow-hidden rounded-md border border-rule bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-rule bg-secondary/40 px-3 py-2">
        <span className="px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          {result ? `${result.format} output` : "Output"}
        </span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={copy} disabled={!result} className={action}>
            {copied === "done" ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
            {copied === "done" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy"}
          </button>
          <button type="button" onClick={download} disabled={!result} className={action}>
            <Download className="size-3.5" /> Download
          </button>
        </div>
      </div>
      <div className="max-h-[560px] flex-1 overflow-auto" aria-live="polite">
        {error ? (
          <div role="alert" className="m-4 flex gap-2.5 rounded-sm border border-destructive/30 bg-destructive/5 p-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <p className="text-[12.5px] leading-relaxed text-destructive">{error}</p>
          </div>
        ) : result ? (
          <pre className="whitespace-pre-wrap break-words px-4 py-4 font-mono text-[11.5px] leading-relaxed text-foreground">
            {result.text}
          </pre>
        ) : (
          <p className="px-5 py-6 text-[13px] leading-relaxed text-muted-foreground">
            {busy ? "Parsing your document. The first run downloads the OCR model, so it can take a while." : "Choose a document and press Parse to see its output here."}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-rule px-3 py-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground">
        <span>{fileName || "no result yet"}</span>
        <span>{result ? `${(result.elapsedMs / 1000).toFixed(2)} s` : ""}</span>
      </div>
    </div>
  );
}
