import type * as Ort from "onnxruntime-web";
import type { Box, Line, Table, WorkerReply } from "../lib/docnano/parse-client";
import { argmax, decodeCtc, logicalRtl, sigmoid } from "./ctc";
import { FormulaReader } from "./math";
import { readingOrder } from "./layout";
import { loadModel, runtimeUrl, type ModelFile } from "./model-store";
import { crop, decodeDetections, letterbox, quarterTurns, stripBounds, type Crop, type Detection, type Raster } from "./pixels";

import { ruledTables } from "./tables";

const scripts = ["base", "cjk", "rtl", "world"] as const;
type Script = typeof scripts[number] | "hw_latin";
type Route = { script: number; handwriting: boolean; math: number };
type Reply = (reply: WorkerReply) => void;
type Inference = { session: Ort.InferenceSession; gpu: boolean };
const floats = (tensor: Ort.Tensor) => tensor.data as Float32Array;
const ceilTo = (n: number, base: number) => Math.ceil(n / base) * base;

type BrowserGpu = {
  requestAdapter(): Promise<{ info: { isFallbackAdapter?: boolean; vendor?: string; architecture?: string; device?: string; description?: string } } | null>;
};

async function hardwareAdapter() {
  const { gpu } = navigator as Navigator & { gpu?: BrowserGpu };
  const adapter = await gpu?.requestAdapter().catch(() => null);
  if (!adapter?.info || adapter.info.isFallbackAdapter ||
      /swiftshader|llvmpipe|software/i.test([adapter.info.vendor, adapter.info.architecture, adapter.info.device, adapter.info.description].join(" "))) return null;
  return adapter;
}

function restoreBox(box: Box, image: Raster, turns: number): Box {
  const [l, t, r, b] = box;
  if (turns === 1) return [image.width - b, l, image.width - t, r];
  if (turns === 2) return [image.width - r, image.height - b, image.width - l, image.height - t];
  if (turns === 3) return [t, image.height - r, b, image.height - l];
  return box;
}

export class PleiasOcr {
  private sessions = new Map<ModelFile, Inference>();
  private ort?: typeof Ort;
  private adapter?: ReturnType<typeof hardwareAdapter>;
  private formulaReader?: FormulaReader;
  private vocab?: Record<Script, string[]>;

  constructor(private reply: Reply, private preferHandwriting = false) {}

  private async runtime() {
    if (!this.ort) {
      const ort: typeof Ort = await import(runtimeUrl("ort/ort.webgpu.min.mjs"));
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = runtimeUrl("ort/");
      ort.env.wasm.proxy = false;
      ort.env.logLevel = "error";
      this.ort = ort;
    }
    return this.ort;
  }

  private async run(name: ModelFile, feeds: Record<string, Ort.Tensor>, outputs: string[], allowGpu = false) {
    let entry = this.sessions.get(name);
    if (!entry) {
      const ort = await this.runtime();
      const bytes = await loadModel(name, this.reply);
      const adapter = allowGpu ? await (this.adapter ??= hardwareAdapter()) : null;
      if (adapter) {
        try {
          ort.env.webgpu.adapter = adapter;
          entry = { session: await ort.InferenceSession.create(bytes, { executionProviders: ["webgpu"] }), gpu: true };
        } catch {
          // This graph or device cannot initialize the WebGPU execution provider.
        }
      }
      entry ??= { session: await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] }), gpu: false };
      this.sessions.set(name, entry);
    }
    try {
      return await entry.session.run(feeds, outputs);
    } catch (error) {
      if (!entry.gpu) throw error;
      this.sessions.delete(name);
      await entry.session.release().catch(() => undefined);
      return this.run(name, feeds, outputs);
    }
  }

  private async batch(crops: Crop[], multiple: number, minimum = 0) {
    const ort = await this.runtime();
    const width = Math.max(minimum, ceilTo(Math.max(...crops.map(c => c.width)), multiple));
    const height = crops[0].height;
    const data = new Float32Array(crops.length * width * height);
    for (let i = 0; i < crops.length; i++) {
      const c = crops[i];
      for (let y = 0; y < height; y++) data.set(c.data.subarray(y * c.width, (y + 1) * c.width), (i * height + y) * width);
    }
    return {
      x: new ort.Tensor("float32", data, [crops.length, 1, height, width]),
      widths: new ort.Tensor("int64", BigInt64Array.from(crops.map(c => BigInt(c.width))), [crops.length]),
    };
  }

  private async detect(image: Raster, width: number, height: number) {
    const { tensor, scale } = letterbox(image, width, height);
    const ort = await this.runtime();
    const result = await this.run("det.onnx", {
      x: new ort.Tensor("float32", tensor.data, [1, 1, height, width]),
    }, ["seg", "dist"], true);
    return { lines: decodeDetections(floats(result.seg), floats(result.dist), result.seg.dims[3], image, scale), scale };
  }

  private async pageOrientation(image: Raster) {
    const { tensor } = letterbox(image, 512, 512);
    const ort = await this.runtime();
    const output = await this.run("orient2_page.onnx", {
      x: new ort.Tensor("float32", tensor.data, [1, 1, 512, 512]),
    }, ["logits"], true);
    const logits = floats(output.logits);
    const rotation = argmax(logits);
    const probability = 1 / logits.reduce((sum, logit) => sum + Math.exp(logit - logits[rotation]), 0);
    return { rotation, probability };
  }

  private async orientLines(image: Raster, lines: Detection[]) {
    const candidates = lines.filter(({ box: [l, t, r, b] }) => r - l > 3 * (b - t) && b - t >= 6)
      .sort((a, b) => b.box[2] - b.box[0] - (a.box[2] - a.box[0])).slice(0, 30);
    if (candidates.length < 5) return { count: candidates.length, flip: false };
    const { x, widths } = await this.batch(candidates.map(line => crop(image, line, 32, "orient")), 16);
    const output = await this.run("orient2_line.onnx", { x, w: widths }, ["logits"]);
    const p = floats(output.logits);
    return { count: p.length, flip: p.reduce((s, v) => s + sigmoid(v), 0) / p.length >= 0.8 &&
        p.filter(v => v > 0).length / p.length >= 0.8 };
  }

  private async findLines(image: Raster) {
    const landscape = image.width > image.height * 1.15;
    const width = landscape ? 1024 : 768;
    const height = landscape ? 768 : 1024;
    return this.detect(image, width, height);
  }

  private async route(image: Raster, lines: Detection[]): Promise<Route[]> {
    const ort = await this.runtime();
    const emb = new Float32Array(lines.length * 128);
    const geo = new Float32Array(lines.length * 8);
    const heights = lines.map(({ box }) => box[3] - box[1]).sort((a, b) => a - b);
    const median = heights[Math.floor(heights.length / 2)];
    for (let i = 0; i < lines.length; i += 24) {
      const chunk = lines.slice(i, i + 24);
      const crops = chunk.map(line => crop(image, line, 32, "route"));
      const { x, widths } = await this.batch(crops, 8, 32);
      const output = await this.run("route_v2_enc.onnx", { x, widths }, ["emb"]);
      emb.set(floats(output.emb), i * 128);
      for (let j = 0; j < chunk.length; j++) {
        const [l, t, r, b] = chunk[j].box;
        const values = crops[j].data;
        const histogram = new Uint32Array(256);
        const mean = values.reduce((sum, value) => {
          histogram[Math.round(value * 255)]++;
          return sum + value;
        }, 0) / values.length;
        const percentile = (p: number) => {
          let count = 0;
          return histogram.findIndex(n => (count += n) > p * (values.length - 1)) / 255;
        };
        geo.set([l / image.width, t / image.height, r / image.width, b / image.height,
          Math.min(4, (b - t) / median), (r - l) / image.width, mean, percentile(.95) - percentile(.05)], (i + j) * 8);
      }
    }
    const output = await this.run("route_v2_page.onnx", {
      emb: new ort.Tensor("float32", emb, [lines.length, 128]),
      geo: new ort.Tensor("float32", geo, [lines.length, 8]),
    }, ["script", "ink", "math"]);
    const logits = floats(output.script), ink = floats(output.ink), math = floats(output.math);
    return lines.map((_, i) => ({ script: argmax(logits.subarray(i * 5, i * 5 + 5)), handwriting: ink[i] >= 0, math: sigmoid(math[i]) }));
  }

  private async recognize(
    script: Script, jobs: { index: number; crop: Crop }[], lines: Detection[], reads: Map<number, Line>,
  ) {
    if (!jobs.length) return;
    this.vocab ??= JSON.parse(new TextDecoder().decode(await loadModel("vocabs.json", this.reply)));
    const vocab = this.vocab![script];
    const sorted = jobs.sort((a, b) => a.crop.width - b.crop.width);
    for (let i = 0; i < sorted.length;) {
      let end = i + 1;
      const frameBudget = script === "cjk" ? 2048 : 8192;
      while (end < sorted.length && end - i < 16 && (end - i + 1) * sorted[end].crop.width <= frameBudget) end++;
      const chunk = sorted.slice(i, end);
      const { x, widths } = await this.batch(chunk.map(job => job.crop), 4);
      const output = await this.run(`rec_${script}.onnx`, { x, w: widths }, ["lg", "ln"]);
      const [, time, classes] = output.lg.dims;
      const logits = floats(output.lg);
      const lengths = output.ln.data as BigInt64Array;
      for (let j = 0; j < chunk.length; j++) {
        const { index } = chunk[j];
        const decoded = decodeCtc(logits.subarray(j * time * classes, (j + 1) * time * classes), Number(lengths[j]), classes, vocab);
        if (decoded.text) reads.set(index, { ...decoded, text: script === "rtl" ? logicalRtl(decoded.text) : decoded.text,
          box: lines[index].box, handwriting: script === "hw_latin" });
      }
      i = end;
    }
  }

  private async recognizeFormulas(image: Raster, lines: Detection[], routes: Route[], reads: Map<number, Line>) {
    const candidates = [...reads].filter(([index, line]) => !line.handwriting &&
      (routes[index].math >= .5 || /[∫∑√²³]/u.test(line.text) || (/=/.test(line.text) && /[+×÷^]/u.test(line.text))))
      .sort(([a], [b]) => routes[b].math - routes[a].math).slice(0, 12);
    if (!candidates.length) return;
    const heights = [...reads.values()].filter(line => !line.handwriting)
      .map(line => line.box[3] - line.box[1]).sort((a, b) => a - b);
    const median = Math.max(1, heights[Math.floor(heights.length / 2)]);
    const stats: [number, number, number] = [
      candidates.length, routes[candidates[0][0]].math, candidates.length / reads.size,
    ];
    this.formulaReader ??= new FormulaReader(await this.runtime(), (name, feeds, outputs) => this.run(name, feeds, outputs),
      name => loadModel(name, this.reply));
    for (const [index, line] of candidates) {
      const latex = await this.formulaReader.read(crop(image, lines[index], 96, "math"), {
        line, stats, probability: routes[index].math, relativeHeight: (line.box[3] - line.box[1]) / median,
      });
      if (latex) line.latex = latex;
    }
  }

  async read(input: Raster, status: () => void): Promise<{ lines: Line[]; tables: Table[] }> {
    let image = input, turns = 0;
    const strip = image.height <= 420 && (image.width / image.height >= 1.8 || image.height <= 220);
    let lines: Detection[];
    if (strip) {
      const box = stripBounds(image);
      lines = box ? [{ box, height: box[3] - box[1], slope: 0, intercept: box[1] }] : [];
    } else {
      const { rotation, probability } = await this.pageOrientation(image);
      if ((rotation === 1 || rotation === 3) && probability >= 0.9) {
        turns = rotation;
        image = quarterTurns(input, turns);
      }
      let detection = await this.findLines(image);
      let vote = await this.orientLines(image, detection.lines);
      if (turns && vote.count < 5) {
        const original = await this.findLines(input);
        const originalVote = await this.orientLines(input, original.lines);
        if (originalVote.count > vote.count) {
          turns = 0;
          image = input;
          detection = original;
          vote = originalVote;
        }
      }
      if (vote.flip || (vote.count < 5 && rotation === 2 && probability >= 0.98)) {
        turns = (turns + 2) % 4;
        image = quarterTurns(input, turns);
        detection = await this.findLines(image);
      }
      lines = detection.lines;
      const heights = lines.map(line => line.height * detection.scale).sort((a, b) => a - b);
      const median = heights[Math.floor(heights.length / 2)];
      if (heights.length >= 8 && median < 12) {
        const scale = Math.min(2048 / Math.max(image.width, image.height), detection.scale * 18 / Math.max(1, median));
        if (scale > detection.scale * 1.15) {
          const zoomed = await this.detect(image, ceilTo(image.width * scale, 32), ceilTo(image.height * scale, 32));
          if (zoomed.lines.length >= lines.length / 2) lines = zoomed.lines;
        }
      }
    }
    if (!lines.length) return { lines: [], tables: [] };
    if (lines.length > 1200) throw new Error("This page has more than 1,200 detected lines. Split or crop it and retry.");
    const routes = await this.route(image, lines);
    const reads = new Map<number, Line>();
    for (const [index, script] of scripts.entries()) {
      const jobs = routes.flatMap((route, i) => route.script === index || (strip && index === 0 && route.script === 4)
        ? [{ index: i, crop: crop(image, lines[i], 64, "recognize") }] : []);
      await this.recognize(script, jobs, lines, reads);
    }
    const hand = routes.flatMap((route, i) => (route.script === 0 || (strip && route.script === 4)) && (route.handwriting || this.preferHandwriting)
      ? [{ index: i, crop: crop(image, lines[i], 64, "recognize") }] : []);
    await this.recognize("hw_latin", hand, lines, reads);
    await this.recognizeFormulas(image, lines, routes, reads);
    status();
    const ordered = readingOrder([...reads.values()], image.width);
    const tables = strip ? [] : ruledTables(image, ordered);
    return {
      lines: ordered.map(line => ({ ...line, box: restoreBox(line.box, input, turns) })),
      tables: tables.map(table => ({ ...table, box: restoreBox(table.box, input, turns) })),
    };
  }
}
