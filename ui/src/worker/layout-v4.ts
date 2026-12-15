import type { InferenceSession } from "onnxruntime-web";
import type { LayoutRegion, WorkerReply } from "../lib/docnano/parse-client";
import { inferenceRuntime } from "./inference-runtime";
import { loadLayoutModel } from "./model-store";

const edge = 800;
const labels = [
  "abstract", "algorithm", "aside_text", "chart", "content", "display_formula", "doc_title",
  "figure_title", "footer", "footer_image", "footnote", "formula_number", "header", "header_image",
  "image", "inline_formula", "number", "paragraph_title", "reference", "reference_content", "seal",
  "table", "text", "vertical_text", "vision_footnote",
];

export class LayoutV4 {
  private session?: InferenceSession;
  warning?: string;

  constructor(private reply: (message: WorkerReply) => void) {}

  async read(source: OffscreenCanvas, width: number, height: number): Promise<LayoutRegion[] | undefined> {
    if (this.warning) return;
    const progress = { type: "progress" as const, label: "Analyzing layout with PP-DocLayoutV4", current: 0, total: 1 };
    try {
      this.reply(progress);
      const ort = await inferenceRuntime();
      if (!this.session) {
        const model = await loadLayoutModel(this.reply);
        this.reply(progress);
        this.session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
      }
      const input = new OffscreenCanvas(edge, edge);
      const context = input.getContext("2d")!;
      context.imageSmoothingQuality = "high";
      context.drawImage(source, 0, 0, edge, edge);
      const { data } = context.getImageData(0, 0, edge, edge);
      input.width = 0;
      const plane = edge * edge;
      const rgb = new Float32Array(3 * plane);
      for (let i = 0; i < plane; i++) {
        rgb[i] = data[i * 4] / 255;
        rgb[plane + i] = data[i * 4 + 1] / 255;
        rgb[2 * plane + i] = data[i * 4 + 2] / 255;
      }
      const shape = (values: number[]) => new ort.Tensor("float32", values, [1, 2]);
      const { fetch_name_0: boxes } = await this.session.run({
        image: new ort.Tensor("float32", rgb, [1, 3, edge, edge]),
        im_shape: shape([edge, edge]),
        scale_factor: shape([edge / height, edge / width]),
      }, ["fetch_name_0"]);
      const values = boxes.data as Float32Array;
      const regions: LayoutRegion[] = [];
      for (let offset = 0; offset + 9 < values.length; offset += 10) {
        const label = labels[values[offset]];
        const confidence = values[offset + 1];
        const corners = values.subarray(offset + 2, offset + 10);
        if (!label || !(confidence >= 0.5) || !corners.every(Number.isFinite)) continue;
        const point = (index: number): [number, number] => [
          Math.max(0, Math.min(width, corners[index])),
          Math.max(0, Math.min(height, corners[index + 1])),
        ];
        regions.push({ label, confidence, polygon: [point(0), point(2), point(4), point(6)] });
      }
      return regions;
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Retry with Advanced layout turned off.";
      this.warning = `Advanced layout could not finish. ${detail}`;
      await this.session?.release().catch(() => undefined);
      this.session = undefined;
    }
  }
}
