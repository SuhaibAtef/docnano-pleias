"use client";

import { useRef, useState } from "react";
import { ResultPanel } from "@/components/docnano/result-panel";
import { UploadPanel } from "@/components/docnano/upload-panel";
import { maxUploadBytes, parseFile, type ParseOptions, type ParseResult } from "@/lib/docnano/parse-client";

export function ParserApp() {
  const [file, setFile] = useState<File | null>(null);
  const [options, setOptions] = useState<ParseOptions>({ format: "markdown", extractBlocks: false, extractImages: false });
  const [result, setResult] = useState<ParseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [parsedName, setParsedName] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  function chooseFile(selected: File | null) {
    setResult(null);
    setError(selected && selected.size > maxUploadBytes ? "File is too large (50 MB maximum)." : null);
    setFile(selected && selected.size <= maxUploadBytes ? selected : null);
  }

  async function run() {
    if (!file) return;
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const parsed = await parseFile(file, options, current.signal);
      setResult(parsed);
      setParsedName(file.name);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setError(caught instanceof Error ? caught.message : "The document could not be parsed.");
    } finally {
      if (controller.current === current) setBusy(false);
    }
  }

  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:items-start">
      <UploadPanel file={file} onFileChange={chooseFile} options={options} onOptionsChange={setOptions} onParse={run} busy={busy} />
      <ResultPanel sourceName={parsedName} result={result} error={error} busy={busy} />
    </div>
  );
}
