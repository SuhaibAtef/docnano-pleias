export type OutputFormat = "markdown" | "json" | "text";
export type Box = [left: number, top: number, right: number, bottom: number];
export type Line = { text: string; box: Box; handwriting?: boolean; confidence?: number; latex?: string };
export type LayoutRegion = {
  label: string;
  confidence: number;
  polygon: [[number, number], [number, number], [number, number], [number, number]];
};
export type Table = { box: Box; rows: string[][] };
export type Page = {
  number: number;
  width: number;
  height: number;
  source: "pdf-text" | "pleias-ocr";
  lines: Line[];
  tables?: Table[];
  layoutRegions?: LayoutRegion[];
};
export type ParsedDocument = { pages: Page[]; elapsedMs: number; layoutWarning?: string };
export type ParseResult = { format: OutputFormat; text: string; elapsedMs: number };
export type WorkerRequest = { file: File; action: "preview" | "parse"; forceOcr?: boolean; preferHandwriting?: boolean; advancedLayout?: boolean };
export type WorkerReply =
  | { type: "preview"; image: Blob }
  | { type: "progress"; label: string; current: number; total: number }
  | { type: "result"; document: ParsedDocument }
  | { type: "error"; message: string };

export const maxUploadBytes = 50 * 1024 * 1024;
export const acceptedTypes = ".pdf,.png,.jpg,.jpeg,.webp";
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const outputMime: Record<OutputFormat, string> = {
  markdown: "text/markdown;charset=utf-8",
  json: "application/json;charset=utf-8",
  text: "text/plain;charset=utf-8",
};

export function resultFileName(name: string, format: OutputFormat) {
  const extension = { markdown: "md", json: "json", text: "txt" }[format];
  return `${name.replace(/\.[^.]+$/, "") || "document"}.${extension}`;
}

export function formatBytes(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}

export function formatResult(document: ParsedDocument, format: OutputFormat): ParseResult {
  const text = format === "json" ? JSON.stringify({ version: 1, pages: document.pages }, null, 2) :
    document.pages.map(page => {
      if (format === "text") return page.lines.map(line => line.text).join("\n");
      const emitted = new Set<Table>();
      const lines = page.lines.flatMap(line => {
        const [l, t, r, b] = line.box;
        const table = page.tables?.find(({ box: [left, top, right, bottom] }) =>
          (l + r) / 2 > left && (l + r) / 2 < right && (t + b) / 2 > top && (t + b) / 2 < bottom);
        if (!table) return [escapeMarkdown(line.text)];
        if (emitted.has(table)) return [];
        emitted.add(table);
        const renderRow = (cells: string[]) => `| ${cells.map(escapeMarkdown).join(" | ")} |`;
        const [first, ...rest] = table.rows;
        return [`\n\n${[renderRow(first), `| ${first.map(() => "---").join(" | ")} |`, ...rest.map(renderRow)].join("\n")}\n\n`];
      });
      const content = lines.join("  \n").trim();
      return document.pages.length > 1 ? `## Page ${page.number}\n\n${content}` : content;
    }).join(format === "markdown" ? "\n\n" : "\n\f\n");
  return { text, format, elapsedMs: document.elapsedMs };
}

function escapeMarkdown(text: string) {
  return text.replace(/[\\`*_{}\[\]<>()#+.!|~>\-=]/g, "\\$&");
}
