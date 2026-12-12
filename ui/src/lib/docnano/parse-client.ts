export type OutputFormat = "markdown" | "json" | "text";

export const outputMime: Record<OutputFormat, string> = {
  markdown: "text/markdown; charset=utf-8",
  json: "application/json; charset=utf-8",
  text: "text/plain; charset=utf-8",
};

export type ParseOptions = {
  format: OutputFormat;
  extractBlocks: boolean;
  extractImages: boolean;
};

export type ParseResult = {
  text: string;
  format: OutputFormat;
  elapsedMs: number;
};

export const acceptedTypes = ".pdf,.png,.jpg,.jpeg,.docx,.pptx,.xlsx";
export const maxUploadBytes = 50 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function resultFileName(sourceName: string, format: OutputFormat): string {
  const extension = format === "json" ? "json" : format === "text" ? "txt" : "md";
  return `parsed_${sourceName.replace(/\.[^.]+$/, "")}.${extension}`;
}

/** Sends the file to the local DocNano server. Throws an Error with a user-safe message. */
export async function parseFile(file: File, options: ParseOptions, signal?: AbortSignal): Promise<ParseResult> {
  const body = new FormData();
  body.append("file", file);
  body.append("format", options.format);
  body.append("extract_blocks", String(options.extractBlocks));
  body.append("extract_images", String(options.extractImages));

  let response: Response;
  try {
    response = await fetch("/api/parse", { method: "POST", body, signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("Could not reach the local DocNano server. Start it with `uv run docnano-ui`.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : "The document could not be parsed.";
    throw new Error(message);
  }
  const data = payload as { text?: unknown; elapsed_ms?: unknown };
  if (typeof data.text !== "string") throw new Error("The server returned an unexpected response.");
  return { text: data.text, format: options.format, elapsedMs: Number(data.elapsed_ms) || 0 };
}
