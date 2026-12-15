import manifest from "./models.json";
import type { WorkerReply } from "../lib/docnano/parse-client";

type ModelFile = keyof typeof manifest.files;
type Progress = (progress: WorkerReply) => void;
export const runtimeUrl = (path: string) => new URL(path, self.location.href).href;

export async function loadModel(file: ModelFile, reply: Progress): Promise<ArrayBuffer> {
  const { size, sha256 } = manifest.files[file];
  const url = runtimeUrl(`models/${manifest.revision}/${file}`);
  const cache = await globalThis.caches?.open(`docnano-pleias-${manifest.revision}`).catch(() => undefined);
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
  // Private preview hosts can require their session cookie even for static model files.
  const response = await fetch(url, { credentials: "same-origin", mode: "same-origin" });
  if (response.status === 401 || response.status === 403) {
    throw new Error(`The host denied access to ${file}. If you are using a private preview, reopen it and try again.`);
  }
  if (!response.ok || !response.body) throw new Error(`Could not download ${file}. Check your connection and retry.`);
  const reader = response.body.getReader();
  const output = new Uint8Array(size);
  let current = 0;
  let lastUpdate = 0;
  reply({ type: "progress", label: `Downloading ${file}`, current, total: size });
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (current + value.length > size) throw new Error(`Unexpected size for ${file}.`);
      output.set(value, current);
      current += value.length;
      if (current === size || performance.now() - lastUpdate >= 100) {
        lastUpdate = performance.now();
        reply({ type: "progress", label: `Downloading ${file}`, current, total: size });
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  if (current !== size || !await valid(output.buffer)) throw new Error(`Integrity check failed for ${file}.`);
  await cache?.put(url, new Response(output)).catch(() => undefined);
  return output.buffer;
}

export type { ModelFile };
