import type * as Ort from "onnxruntime-web";
import type { Line } from "../lib/docnano/parse-client";
import { argmax, sigmoid } from "./ctc";
import type { ModelFile } from "./model-store";
import type { Crop } from "./pixels";

type Vocabulary = { itos: string[]; base_itos: string[]; merges: [number, number, number][] };
type Gate = { idx?: number[]; w: number[]; mu: number[]; sd: number[]; b: number };
type Run = (name: ModelFile, inputs: Record<string, Ort.Tensor>, outputs: string[]) => Promise<Ort.InferenceSession.ReturnType>;

function tokens(vocab: Vocabulary, ids: number[]) {
  const expanded = vocab.base_itos.map(value => [value]);
  for (const [left, right, id] of vocab.merges) expanded[id] = [...expanded[left], ...expanded[right]];
  const result: string[] = [];
  for (const value of ids.flatMap(id => id > 3 ? expanded[id] ?? [] : [])) {
    if (value === "\\cont") continue;
    const token = value.replace(/^(?:\\right)?[\])}|]1$/, match => match.slice(0, -1)).replaceAll("␣", " ");
    if (/^\\[a-z]+$/i.test(result.at(-1) ?? "") && /^[a-z]/i.test(token)) result.push(" ");
    result.push(token);
  }
  return result.join("").trim();
}

function editDistance(a: string, b: string) {
  if (!(a.length || b.length)) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + Number(a[i - 1] !== b[j - 1]));
    }
    previous = current;
  }
  return previous[b.length] / Math.max(a.length, b.length);
}

export type MathCandidate = { line: Line; probability: number; relativeHeight: number; stats: [number, number, number] };

function features({ line, probability, relativeHeight, stats }: MathCandidate, reading: string, confidence: number) {
  const draft = line.text;
  const n = Math.max(1, draft.length);
  const clean = (text: string) => text.replace(/\\[a-z]+|[{}$^_\s\\]/gi, "");
  const a = clean(draft), b = clean(reading);
  const fraction = (pattern: RegExp) => (draft.match(pattern)?.length ?? 0) / n;
  return [
    confidence, line.confidence ?? 0, probability, Number(Boolean(line.handwriting)), Math.log1p(draft.length), Math.log1p(b.length),
    (b.length + 1) / (a.length + 1), editDistance(a.slice(0, 300), b.slice(0, 300)),
    fraction(/\p{Nd}/gu), fraction(/\p{L}/gu), fraction(/\p{Lu}/gu), fraction(/[=+*/<>^_()[\]{}|\-]/g), fraction(/ /g),
    Number(draft.includes("=")), fraction(/[^\x00-\x7F]/gu),
    (reading.match(/\\/g)?.length ?? 0) / Math.max(1, reading.length), (reading.match(/\$/g)?.length ?? 0) / Math.max(1, reading.length),
    Math.log1p(stats[0]), stats[1], stats[2], relativeHeight,
  ];
}

function gate(config: Gate, values: number[]) {
  return sigmoid(config.w.reduce((score, weight, i) => score + weight * (values[config.idx?.[i] ?? i] - config.mu[i]) / config.sd[i], config.b));
}

export class FormulaReader {
  private config?: { vocab: Vocabulary; accept: Gate; pregate: Gate };

  constructor(
    private ort: typeof Ort,
    private run: Run,
    private load: (name: ModelFile) => Promise<ArrayBuffer>,
  ) {}

  async read(crop: Crop, candidate: MathCandidate) {
    const json = async (name: ModelFile) => JSON.parse(new TextDecoder().decode(await this.load(name)));
    this.config ??= {
      pregate: await json("pregate_v0.json"),
      accept: await json("accept_v2.json"),
      vocab: await json("math1d_v2_vocab.json"),
    };
    if (gate(this.config.pregate, features(candidate, "", 0)) < .15) return undefined;

    const { Tensor } = this.ort;
    const width = Math.ceil(crop.width / 8) * 8;
    const padded = new Float32Array(width * crop.height);
    for (let row = 0; row < crop.height; row++) padded.set(crop.data.subarray(row * crop.width, (row + 1) * crop.width), row * width);
    const scalar = (value: number) => new Tensor("int64", [BigInt(value)], [1]);
    const { ck, cv, cmask } = await this.run("math1d_v2_enc.onnx", {
      x: new Tensor("float32", padded, [1, 1, crop.height, width]),
      w: scalar(crop.width),
    }, ["ck", "cv", "cmask"]);
    const emptyCache = () => new Tensor("float32", new Float32Array(), [3, 1, 8, 0, 24]);
    let sk: Ort.Tensor = emptyCache(), sv: Ort.Tensor = emptyCache();
    let token = 1, totalConfidence = 0;
    const ids: number[] = [];
    const continuation = this.config.vocab.itos.indexOf("\\cont");
    for (let step = 0; step < 160; step++) {
      const output = await this.run("math1d_v2_dec_step_kv.onnx", {
        tok: scalar(token), pos_t: scalar(step), sk, sv, ck, cv, cmask,
      }, ["logits", "nsk", "nsv"]);
      sk = output.nsk;
      sv = output.nsv;
      const logits = output.logits.data as Float32Array;
      if (!step && continuation >= 0) logits[continuation] = -Infinity;
      token = argmax(logits);
      if (token === 2) {
        const reading = tokens(this.config.vocab, ids);
        return reading.includes("$") && gate(this.config.accept, features(candidate, reading, totalConfidence / Math.max(1, ids.length))) >= .5
          ? reading : undefined;
      }
      ids.push(token);
      totalConfidence += 1 / logits.reduce((sum, value) => sum + Math.exp(value - logits[token]), 0);
    }
    return undefined;
  }
}
