import type * as Ort from "onnxruntime-web";
import { runtimeUrl } from "./model-store";

let runtime: Promise<typeof Ort> | undefined;

export function inferenceRuntime() {
  return runtime ??= import(runtimeUrl("ort/ort.webgpu.min.mjs")).then((ort: typeof Ort) => {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = runtimeUrl("ort/");
    ort.env.wasm.proxy = false;
    ort.env.logLevel = "error";
    return ort;
  });
}
