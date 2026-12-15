import type * as Pdf from "pdfjs-dist";
import type { PDFPageProxy } from "pdfjs-dist";
import type { Box, Line, Page, WorkerReply, WorkerRequest } from "../lib/docnano/parse-client";
import { readingOrder } from "./layout";
import { LayoutV4 } from "./layout-v4";
import { runtimeUrl } from "./model-store";
import { PleiasOcr } from "./ocr";
import { grayscale } from "./pixels";
import { cellAt, findRuledGrids, readTables, type TableGrid } from "./tables";

type Reply = (message: WorkerReply) => void;
type CanvasPair = { canvas: OffscreenCanvas; context: OffscreenCanvasRenderingContext2D };
const maxRasterEdge = 2600;
const maxPages = 150;

class WorkerCanvasFactory {
  getNoAlphaContext(canvas: OffscreenCanvas) {
    return canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  }
  create(width: number, height: number): CanvasPair {
    const canvas = new OffscreenCanvas(width, height);
    return { canvas, context: canvas.getContext("2d")! };
  }
  reset(pair: CanvasPair, width: number, height: number) {
    pair.canvas.width = width;
    pair.canvas.height = height;
  }
  destroy(pair: CanvasPair) {
    pair.canvas.width = pair.canvas.height = 0;
  }
}

async function openPdf(file: File) {
  const pdfjs: typeof Pdf = await import(runtimeUrl("pdf/pdf.mjs"));
  const data = new Uint8Array(await file.arrayBuffer());
  const port = new Worker(runtimeUrl("pdf/pdf.worker.mjs"), { type: "module" });
  const worker = pdfjs.PDFWorker.create({ port });
  const task = pdfjs.getDocument({
    data,
    worker,
    CanvasFactory: WorkerCanvasFactory,
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
    isOffscreenCanvasSupported: true,
    maxImageSize: 36_000_000,
    canvasMaxAreaInBytes: 48_000_000,
    cMapUrl: runtimeUrl("pdf/cmaps/"),
    cMapPacked: true,
    standardFontDataUrl: runtimeUrl("pdf/standard_fonts/"),
    wasmUrl: runtimeUrl("pdf/wasm/"),
    iccUrl: runtimeUrl("pdf/iccs/"),
    useWorkerFetch: true,
    disableWorkerRendering: true,
  });
  return { task, worker, port };
}

async function renderPdf(page: PDFPageProxy, edge: number, preferredScale: number) {
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(preferredScale, edge / Math.max(base.width, base.height)) });
  const canvas = new OffscreenCanvas(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
  await page.render({
    canvas: canvas as unknown as HTMLCanvasElement,
    canvasContext: canvas.getContext("2d") as unknown as CanvasRenderingContext2D,
    viewport,
    annotationMode: 0,
    background: "white",
  }).promise;
  return canvas;
}

async function readNative(page: PDFPageProxy) {
  const viewport = page.getViewport({ scale: 1 });
  const { items } = await page.getTextContent();
  const lines: Line[] = [];
  let grids: TableGrid[] = [];
  if (items.filter(item => "str" in item && item.str.trim()).length >= 4) {
    try {
      const canvas = await renderPdf(page, 1800, 2);
      try {
        const scaleX = viewport.width / canvas.width;
        const scaleY = viewport.height / canvas.height;
        grids = findRuledGrids(grayscale(canvas)).map(({ x, y }) => ({
          x: x.map(value => value * scaleX),
          y: y.map(value => value * scaleY),
        }));
      } finally {
        canvas.width = 0;
      }
    } catch {
      // Native text can still be extracted if the page graphics fail to render.
    }
  }
  const cellKey = (box: Box) => {
    for (const [index, grid] of grids.entries()) {
      const cell = cellAt(grid, box);
      if (cell) return `${index}/${cell.row}/${cell.column}`;
    }
    return "";
  };
  let active: Line | undefined;
  let activeCell = "";
  for (const item of items) {
    if (!("str" in item)) continue;
    if (!item.str.trim()) {
      if (active && item.str) active.text += item.str;
      if (item.hasEOL) active = undefined;
      continue;
    }
    const [a, b, c, d, x, y] = item.transform;
    const height = Math.hypot(c, d) || item.height || Math.hypot(a, b) || 1;
    const angle = Math.atan2(b, a);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const points = [[x, y], [x + dx * item.width, y + dy * item.width],
      [x - dy * height, y + dx * height], [x + dx * item.width - dy * height, y + dy * item.width + dx * height]]
      .map(([px, py]) => viewport.convertToViewportPoint(px, py));
    const box: Box = [
      Math.max(0, Math.min(...points.map(p => p[0]))), Math.max(0, Math.min(...points.map(p => p[1]))),
      Math.min(viewport.width, Math.max(...points.map(p => p[0]))), Math.min(viewport.height, Math.max(...points.map(p => p[1]))),
    ];
    if (box[2] <= box[0] || box[3] <= box[1]) continue;
    const cell = cellKey(box);
    const gap = active ? Math.max(box[0] - active.box[2], active.box[0] - box[2]) : Infinity;
    if (active && activeCell === cell && Math.abs(active.box[3] - box[3]) < height * 0.45 && gap <= height * 1.6) {
      if (gap > height * 0.13 && !active.text.endsWith(" ") && !item.str.startsWith(" ")) active.text += " ";
      active.text += item.str;
      active.box = [Math.min(active.box[0], box[0]), Math.min(active.box[1], box[1]),
        Math.max(active.box[2], box[2]), Math.max(active.box[3], box[3])];
    } else {
      active = { text: item.str, box };
      activeCell = cell;
      lines.push(active);
    }
    if (item.hasEOL) active = undefined;
  }
  const ordered = readingOrder(lines.map(line => ({ ...line, text: line.text.trim() })), viewport.width);
  return { lines: ordered, tables: readTables(grids, ordered, 3) };
}

async function renderImage(file: File, edge: number) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

async function preview(canvas: OffscreenCanvas, reply: Reply) {
  try {
    reply({ type: "preview", image: await canvas.convertToBlob({ type: "image/webp", quality: 0.85 }) });
  } finally {
    canvas.width = 0;
  }
}

async function checkFormat(file: File) {
  const header = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const suffix = file.name.split(".").at(-1)?.toLowerCase();
  const startsWith = (signature: number[]) => signature.every((byte, i) => header[i] === byte);
  const ascii = new TextDecoder("latin1").decode(header);
  const valid = suffix === "pdf" ? ascii.includes("%PDF-") :
    suffix === "png" ? startsWith([137, 80, 78, 71, 13, 10, 26, 10]) :
      suffix === "jpg" || suffix === "jpeg" ? startsWith([255, 216, 255]) :
        suffix === "webp" && ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
  if (!valid) throw new Error("The file contents do not match the selected document type.");
  return suffix === "pdf";
}

export async function processDocument({ file, action, forceOcr, preferHandwriting, advancedLayout }: WorkerRequest, reply: Reply) {
  const started = performance.now();
  const isPdf = await checkFormat(file);
  const pages: Page[] = [];
  const ocr = new PleiasOcr(reply, preferHandwriting);
  const layout = action === "parse" && advancedLayout ? new LayoutV4(reply) : undefined;
  if (!isPdf) {
    if (action === "preview") {
      await preview(await renderImage(file, 800), reply);
      return;
    }
    const canvas = await renderImage(file, maxRasterEdge);
    const layoutRegions = await layout?.read(canvas, canvas.width, canvas.height);
    const pixels = grayscale(canvas);
    canvas.width = 0;
    const status = () => reply({ type: "progress", label: "Recognizing image", current: 0, total: 1 });
    status();
    pages.push({ number: 1, source: "pleias-ocr", width: pixels.width, height: pixels.height, layoutRegions, ...await ocr.read(pixels, status) });
  } else {
    const { task, worker, port } = await openPdf(file);
    try {
      const pdf = await task.promise;
      if (action === "preview") {
        const page = await pdf.getPage(1);
        await preview(await renderPdf(page, 800, 1.25), reply);
        return;
      }
      if (pdf.numPages > maxPages) throw new Error(`This PDF has more than ${maxPages} pages. Split it into smaller documents and retry.`);
      for (let number = 1; number <= pdf.numPages; number++) {
        const status = () => reply({ type: "progress", label: `Processing page ${number} of ${pdf.numPages}`, current: number - 1, total: pdf.numPages });
        status();
        const page = await pdf.getPage(number);
        try {
          const viewport = page.getViewport({ scale: 1 });
          let native: Awaited<ReturnType<typeof readNative>> | undefined;
          if (!forceOcr) {
            try { native = await readNative(page); } catch { /* A damaged text layer can still render. */ }
          }
          if (native?.lines.some(line => /[\p{L}\p{N}]/u.test(line.text))) {
            let layoutRegions: Page["layoutRegions"];
            if (layout && !layout.warning) {
              try {
                const canvas = await renderPdf(page, 1200, 2);
                try {
                  layoutRegions = await layout.read(canvas, viewport.width, viewport.height);
                } finally {
                  canvas.width = 0;
                }
              } catch {
                layout.warning = `Advanced layout could not render page ${number}. The extracted text is still available.`;
              }
            }
            pages.push({ number, source: "pdf-text", width: viewport.width, height: viewport.height, layoutRegions, ...native });
          } else {
            const canvas = await renderPdf(page, maxRasterEdge, 2.5);
            const layoutRegions = await layout?.read(canvas, viewport.width, viewport.height);
            const raster = grayscale(canvas);
            canvas.width = 0;
            const parsed = await ocr.read(raster, status);
            const sx = viewport.width / raster.width, sy = viewport.height / raster.height;
            const scaleBox = ([l, t, r, b]: Box): Box => [l * sx, t * sy, r * sx, b * sy];
            const lines = parsed.lines.map(line => ({ ...line, box: scaleBox(line.box) }));
            const tables = parsed.tables.map(table => ({ ...table, box: scaleBox(table.box) }));
            pages.push({ number, source: "pleias-ocr", width: viewport.width, height: viewport.height, lines, tables, layoutRegions });
          }
        } finally {
          page.cleanup();
        }
      }
    } finally {
      try {
        await task.destroy();
      } finally {
        worker.destroy();
        port.terminate();
      }
    }
  }
  reply({ type: "result", document: { pages, elapsedMs: performance.now() - started, layoutWarning: layout?.warning } });
}
