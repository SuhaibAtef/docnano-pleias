import manifest from "./models.json";
import layout from "./layout-model.json";
import type { WorkerReply } from "../lib/docnano/parse-client";

type ModelFile = keyof typeof manifest.files;
type Progress = (progress: WorkerReply) => void;
export const runtimeUrl = (path: string) => new URL(path, self.location.href).href;

export async function loadModel(file: ModelFile, reply: Progress): Promise<ArrayBuffer> {
  return loadAsset(file, { ...manifest.files[file], revision: manifest.revision }, reply);
}

export function loadLayoutModel(reply: Progress): Promise<ArrayBuffer> {
  return loadAsset(layout.file, layout, reply);
}

async function loadAsset(file: string, asset: { revision: string; size: number; sha256: string; partBytes?: number }, reply: Progress) {
  const { revision, size, sha256, partBytes } = asset;
  const url = runtimeUrl(`models/${revision}/${file}`);
  const cache = await globalThis.caches?.open(`docnano-${partBytes ? "layout" : "pleias"}-${revision}`).catch(() => undefined);
  const valid = async (buffer: ArrayBuffer) => {
    if (buffer.byteLength !== size) return false;
    const hash = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("") === sha256;
  };
  const cached = await cache?.match(url).catch(() => undefined);
  if (cached) {
    const buffer = await cached.arrayBuffer();
    if (await valid(buffer)) return buffer;
    await cache?.delete(url).catch(() => undefined);
  }
  const output = new Uint8Array(size);
  let current = 0;
  let lastUpdate = 0;
  const report = () => reply({ type: "progress", label: `Downloading ${file}`, current, total: size });
  report();
  for (let index = 0; current < size; index++) {
    const target = partBytes ? `${url}.part${index}` : url;
    const end = partBytes ? Math.min(size, current + partBytes) : size;
    // Private preview hosts can require their session cookie for static model files.
    const response = await fetch(target, { credentials: "same-origin", mode: "same-origin" });
    if (response.status === 401 || response.status === 403) {
      throw new Error(`The host denied access to ${file}. If you are using a private preview, reopen it and try again.`);
    }
    if (!response.ok || !response.body) throw new Error(`Could not download ${file}. Check your connection and retry.`);
    const reader = response.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (current + value.length > end) throw new Error(`Unexpected size for ${file}.`);
        output.set(value, current);
        current += value.length;
        if (current === size || performance.now() - lastUpdate >= 100) {
          lastUpdate = performance.now();
          report();
        }
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    if (current !== end) throw new Error(`Incomplete download for ${file}.`);
  }
  if (current !== size || !await valid(output.buffer)) throw new Error(`Integrity check failed for ${file}.`);
  await cache?.put(url, new Response(output)).catch(() => undefined);
  return output.buffer;
}

export type { ModelFile };
