import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const publicDir = "public/runtime";
const ortDir = dirname(require.resolve("onnxruntime-web"));
const pdfDir = dirname(dirname(require.resolve("pdfjs-dist")));
const { revision, files } = JSON.parse(await readFile("src/worker/models.json", "utf8"));
const layout = JSON.parse(await readFile("src/worker/layout-model.json", "utf8"));

await Promise.all(["ort", "pdf", `models/${revision}`, `models/${layout.revision}`].map(path => mkdir(join(publicDir, path), { recursive: true })));
const ortAssets = ["ort.webgpu.min.mjs", "ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"];
await Promise.all([
  ...ortAssets.map(name => copyFile(join(ortDir, name), join(publicDir, "ort", name))),
  ...["cmaps", "standard_fonts", "wasm", "iccs"].map(name => cp(join(pdfDir, name), join(publicDir, "pdf", name), { recursive: true })),
  ...["pdf.mjs", "pdf.worker.mjs"].map(name => copyFile(join(pdfDir, "build", name), join(publicDir, "pdf", name))),
  copyFile(join(pdfDir, "LICENSE"), join(publicDir, "pdf", "LICENSE")),
  build({ entryPoints: ["src/worker/index.ts"], outfile: join(publicDir, "document-worker.mjs"),
    bundle: true, format: "esm", platform: "browser", target: "es2022", minify: true, legalComments: "inline" }),
]);
const modelDir = join(publicDir, "models", revision);
await copyFile("../THIRD_PARTY_NOTICES.md", join(publicDir, "THIRD_PARTY_NOTICES.md"));
await copyFile("../LICENSE", join(publicDir, "LICENSE"));
await cp("notices", join(publicDir, "notices"), { recursive: true });
await cp("src/assets/fonts/ibm-plex", join(publicDir, "notices", "ibm-plex"), {
  recursive: true, filter: file => !file.endsWith(".woff2"),
});
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
for (const [name, { size, sha256 }] of Object.entries(files)) {
  const target = join(modelDir, name);
  const valid = bytes => bytes.length === size && sha(bytes) === sha256;
  let bytes = await readFile(target).catch(() => null);
  if (bytes && valid(bytes)) continue;
  if (process.env.PLEIAS_ASSET_SOURCE) {
    bytes = await readFile(join(process.env.PLEIAS_ASSET_SOURCE, name));
  } else {
    const url = `https://huggingface.co/PleIAs/Pleias-OCR/resolve/${revision}/onnx/${name}?download=true`;
    const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`Model download for ${name} returned ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (!valid(bytes)) throw new Error(`Model integrity check failed for ${name}`);
  const temporary = `${target}.${process.pid}.tmp`;
  try {
    await writeFile(temporary, bytes);
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
  console.log(`Verified ${name} (${size} bytes)`);
}

const layoutDir = join(publicDir, "models", layout.revision);
const count = Math.ceil(layout.size / layout.partBytes);
const parts = Array.from({ length: count }, (_, i) => join(layoutDir, `${layout.file}.part${i}`));
const existing = await Promise.all(parts.map(path => readFile(path).catch(() => null)));
const validParts = existing.every((data, index) =>
  data?.length === Math.min(layout.partBytes, layout.size - index * layout.partBytes));
const layoutHash = createHash("sha256");
if (validParts) for (const part of existing) layoutHash.update(part);
if (!validParts || layoutHash.digest("hex") !== layout.sha256) {
  let bytes;
  if (process.env.DOC_LAYOUT_ASSET_FILE) {
    bytes = await readFile(process.env.DOC_LAYOUT_ASSET_FILE);
  } else {
    const url = `https://huggingface.co/${layout.repository}/resolve/${layout.revision}/${layout.sourceFile}?download=true`;
    const response = await fetch(url, { signal: AbortSignal.timeout(180_000) });
    if (!response.ok) throw new Error(`Layout model download returned ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (bytes.length !== layout.size || sha(bytes) !== layout.sha256) throw new Error("Layout model integrity check failed");
  for (const [i, target] of parts.entries()) {
    const start = i * layout.partBytes;
    const temporary = `${target}.${process.pid}.tmp`;
    try {
      await writeFile(temporary, bytes.subarray(start, start + layout.partBytes));
      await rename(temporary, target);
    } finally {
      await rm(temporary, { force: true });
    }
  }
  console.log(`Verified and split ${layout.file} into ${count} static assets`);
}
