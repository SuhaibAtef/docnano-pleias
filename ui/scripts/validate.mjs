import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { posix } from "node:path";

const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
const { revision, files } = JSON.parse(await readFile("src/worker/models.json", "utf8"));
const layout = JSON.parse(await readFile("src/worker/layout-model.json", "utf8"));
const required = ["index.html", "app/index.html", "docs/index.html", "404.html", ".nojekyll", "robots.txt", "sitemap.xml",
  "runtime/document-worker.mjs", "runtime/pdf/pdf.mjs", "runtime/pdf/pdf.worker.mjs",
  "runtime/ort/ort.webgpu.min.mjs", "runtime/ort/ort-wasm-simd-threaded.asyncify.mjs",
  "runtime/ort/ort-wasm-simd-threaded.asyncify.wasm", "runtime/notices/npm-dependencies.txt",
  "runtime/notices/Pleias-OCR-MIT.txt", "runtime/notices/ONNX-Runtime-LICENSE.txt", "runtime/THIRD_PARTY_NOTICES.md"];
for (const path of required) {
  if (!(await stat(`out/${path}`)).isFile()) throw new Error(`Missing static asset ${path}`);
}
for (const route of ["index.html", "app/index.html", "docs/index.html"]) {
  const html = await readFile(`out/${route}`, "utf8");
  const resources = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]).filter(url => url.includes("/_next/"));
  if (!resources.length) throw new Error(`No Next.js assets found in ${route}`);
  for (const url of resources) {
    if (!url.startsWith(`${base}/_next/`)) throw new Error(`Unexpected base path ${url}`);
    await stat(`out/${posix.normalize(url.slice(base.length + 1)).split("?")[0]}`);
  }
}
for (const [name, { size, sha256 }] of Object.entries(files)) {
  const data = await readFile(`out/runtime/models/${revision}/${name}`);
  if (data.length !== size || createHash("sha256").update(data).digest("hex") !== sha256) {
    throw new Error(`Invalid deployed model ${name}`);
  }
}

const hash = createHash("sha256");
for (let i = 0; i < Math.ceil(layout.size / layout.partBytes); i++) {
  const file = `out/runtime/models/${layout.revision}/${layout.file}.part${i}`;
  const data = await readFile(file);
  if (data.length !== Math.min(layout.partBytes, layout.size - i * layout.partBytes)) {
    throw new Error(`Unexpected layout model part size for ${file}`);
  }
  hash.update(data);
}
if (hash.digest("hex") !== layout.sha256) throw new Error("Invalid deployed layout model");
console.log(`Validated static routes, workers, notices, ${Object.keys(files).length} Pleias assets and the PP-DocLayoutV4 model.`);
