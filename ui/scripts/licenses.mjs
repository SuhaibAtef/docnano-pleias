import { execFileSync } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const data = JSON.parse(execFileSync("pnpm", ["licenses", "list", "--prod", "--json"], {
  encoding: "utf8", maxBuffer: 8 * 1024 * 1024,
}));
const allowed = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "0BSD", "CC-BY-4.0", "CC0-1.0"]);
const notices = new Set();
let count = 0;
for (const [license, entries] of Object.entries(data)) {
  for (const entry of entries) {
    // Next's optional native build package is never copied into the static export.
    const buildOnly = license === "LGPL-3.0-or-later" && entry.name.startsWith("@img/sharp-libvips-");
    if (!allowed.has(license) && !buildOnly) throw new Error(`Review ${entry.name} (${license}) before shipping.`);
    count++;
    if (buildOnly) continue;
    const headers = [`${entry.name} ${entry.versions.join(", ")} (${license})`, entry.author, entry.homepage].filter(Boolean);
    const texts = new Set();
    for (const path of entry.paths) {
      const names = await readdir(path);
      for (const name of names.filter(value => /^(LICENSE|LICENCE|COPYING|NOTICE)([.-].*|)$/i.test(value))) {
        texts.add(await readFile(join(path, name), "utf8"));
      }
    }
    notices.add([...headers, ...texts].join("\n\n"));
  }
}
if (!count) throw new Error("No installed packages were audited.");
await mkdir("public/runtime/notices", { recursive: true });
await writeFile("public/runtime/notices/npm-dependencies.txt", [...notices].sort().join("\n\n--------------------\n\n"));
console.log(`Checked licenses for ${count} production package entries.`);
