"use client";

import { useEffect, useRef, useState } from "react";
import { ResultPanel } from "@/components/docnano/result-panel";
import { UploadPanel } from "@/components/docnano/upload-panel";
import { basePath, formatResult, maxUploadBytes, type OutputFormat, type ParsedDocument, type WorkerReply, type WorkerRequest } from "@/lib/docnano/parse-client";

type Progress = Extract<WorkerReply, { type: "progress" }>;

export function ParserApp() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<OutputFormat>("markdown");
  const [forceOcr, setForceOcr] = useState(false);
  const [preferHandwriting, setPreferHandwriting] = useState(false);
  const [advancedLayout, setAdvancedLayout] = useState(false);
  const [result, setResult] = useState<ParsedDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewStatus, setPreviewStatus] = useState("");
  const worker = useRef<Worker | null>(null);
  const preview = useRef<Worker | null>(null);
  const previewObject = useRef("");
  const busy = Boolean(progress);

  useEffect(() => () => {
    worker.current?.terminate();
    preview.current?.terminate();
    if (previewObject.current) URL.revokeObjectURL(previewObject.current);
  }, []);

  function start(request: WorkerRequest) {
    const processingWorker = new Worker(`${basePath}/runtime/document-worker.mjs`, { type: "module" });
    processingWorker.postMessage(request);
    return processingWorker;
  }

  function chooseFile(selected: File | null) {
    worker.current?.terminate();
    worker.current = null;
    preview.current?.terminate();
    preview.current = null;
    if (previewObject.current) URL.revokeObjectURL(previewObject.current);
    previewObject.current = "";
    setPreviewUrl("");
    setPreviewStatus("");
    setProgress(null);
    setForceOcr(false);
    setResult(null);
    setNote("");
    const validation = !selected ? null : selected.size === 0 ? "The selected file is empty." :
      selected.size > maxUploadBytes ? "File is too large (50 MB maximum)." :
        !/\.(pdf|png|jpe?g|webp)$/i.test(selected.name) ? "Choose a PDF, PNG, JPEG or WebP file." : null;
    setError(validation);
    setFile(validation ? null : selected);
    if (!selected || validation) return;
    setPreviewStatus("Preparing preview…");
    try {
      const current = start({ file: selected, action: "preview" });
      preview.current = current;
      const finish = (image?: Blob) => {
        if (current !== preview.current) return;
        if (image) {
          previewObject.current = URL.createObjectURL(image);
          setPreviewUrl(previewObject.current);
        }
        setPreviewStatus(image ? "" : "Preview unavailable. You can still try parsing.");
        current.terminate();
        preview.current = null;
      };
      current.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
        if (data.type === "preview") finish(data.image);
        if (data.type === "error") finish();
      };
      current.onerror = () => finish();
    } catch {
      setPreviewStatus("Preview unavailable. You can still try parsing.");
    }
  }

  function cancel() {
    worker.current?.terminate();
    worker.current = null;
    setProgress(null);
    setNote("Processing cancelled. You can parse this file again.");
  }

  function run() {
    if (!file || worker.current) return;
    setError(null);
    setNote("");
    setResult(null);
    setProgress({ type: "progress", label: "Opening document", current: 0, total: 1 });
    try {
      const current = start({ file, action: "parse", forceOcr, preferHandwriting, advancedLayout });
      worker.current = current;
      const finish = () => {
        current.terminate();
        worker.current = null;
        setProgress(null);
      };
      current.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
        if (worker.current !== current) return;
        if (data.type === "progress") setProgress(data);
        if (data.type === "result") {
          setResult(data.document);
          if (data.document.pages.every(page => !page.lines.length)) setNote("No readable text found.");
          finish();
        }
        if (data.type === "error") {
          setError(data.message);
          finish();
        }
      };
      current.onerror = () => {
        if (worker.current !== current) return;
        setError("The processing worker stopped. Retry with a smaller document or a current browser.");
        finish();
      };
    } catch {
      setError("This browser could not start the document worker.");
      setProgress(null);
    }
  }

  const tableCount = result?.pages.reduce((sum, page) => sum + (page.tables?.length ?? 0), 0) ?? 0;

  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:items-start">
      <UploadPanel file={file} onFileChange={chooseFile} format={format} onFormat={setFormat}
        forceOcr={forceOcr} onForceOcr={setForceOcr} preferHandwriting={preferHandwriting}
        onPreferHandwriting={setPreferHandwriting} advancedLayout={advancedLayout} onAdvancedLayout={setAdvancedLayout} onParse={run} onCancel={cancel} busy={busy}
        previewUrl={previewUrl} previewStatus={previewStatus} layoutPage={result?.pages[0]} />
      <div className="min-w-0 space-y-3">
        {progress && (
          <div role="status" className="rounded-md border border-rule bg-card px-4 py-3 text-[13px]">
            <label htmlFor="parse-progress">{progress.label}</label>
            <progress id="parse-progress" className="mt-2 block h-2 w-full accent-primary" max={progress.total} value={progress.current} />
          </div>
        )}
        {note && <p role="status" className="text-[13px] text-muted-foreground">{note}</p>}
        {result?.layoutWarning && <p role="status" className="text-[13px] text-muted-foreground">{result.layoutWarning}</p>}
        {tableCount > 0 && (
          <p role="status" className="text-[13px] text-muted-foreground">
            {tableCount === 1 ? "1 table detected." : `${tableCount} tables detected.`}
            {format === "text" && " Switch to Markdown or JSON to keep rows and columns."}
          </p>
        )}
        <ResultPanel sourceName={file?.name ?? null} result={result && formatResult(result, format)} error={error} busy={busy} />
      </div>
    </div>
  );
}
