import { deflateSync } from "node:zlib";
import type { Page } from "@playwright/test";

function makePdf(objects: (string | Buffer)[]) {
  const output = [Buffer.from("%PDF-1.4\n")];
  let length = output[0].length;
  const offsets = [0];
  for (const [i, content] of objects.entries()) {
    offsets.push(length);
    const object = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.from(content), Buffer.from("\nendobj\n")]);
    output.push(object);
    length += object.length;
  }
  output.push(Buffer.from(`xref\n0 ${offsets.length}\n0000000000 65535 f \n` +
    offsets.slice(1).map(x => `${String(x).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`));
  return Buffer.concat(output);
}

function stream(body: string | Buffer, options = "") {
  return Buffer.concat([Buffer.from(`<< /Length ${Buffer.byteLength(body)} ${options} >>\nstream\n`),
    Buffer.from(body), Buffer.from("\nendstream")]);
}

export function nativePdf(contents = "BT /F1 24 Tf 64 680 Td (Native text stays on this device) Tj ET") {
  return makePdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    stream(contents),
  ]);
}

export function nativeTablePdf() {
  const columns = [60, 125, 192];
  const rows = [680, 656, 632, 608];
  const grid = [
    ...columns.map(x => `${x} 608 m ${x} 680 l`),
    ...rows.map(y => `60 ${y} m 192 ${y} l`),
  ].join("\n");
  const labels = [["Item name", "Count"], ["Apples", "Three"], ["Pears", "Seven"]];
  const text = labels.flatMap(([left, right], i) => [
    `BT /F1 11 Tf 64 ${667 - i * 24} Td (${left}) Tj ET`,
    `BT /F1 11 Tf 128 ${667 - i * 24} Td (${right}) Tj ET`,
  ]).join("\n");
  return nativePdf(`0.8 w\n${grid}\nS\nBT /F1 20 Tf 60 720 Td (Inventory) Tj ET\n${text}`);
}

export async function scanFixtures(page: Page) {
  const width = 1000, height = 1200;
  const { gray, png } = await page.evaluate(({ width, height }) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "black";
    ctx.font = "48px sans-serif";
    ["A private document", "Text is recognized locally", "The total is forty two", "No document upload",
      "Keep a copy for your records", "The quick brown fox"].forEach((line, i) => ctx.fillText(line, 80, 180 + i * 90));
    const rgba = ctx.getImageData(0, 0, width, height).data;
    const plane = new Uint8Array(width * height);
    for (let i = 0; i < plane.length; i++) plane[i] = rgba[i * 4];
    let bytes = "";
    for (let offset = 0; offset < plane.length; offset += 8192) bytes += String.fromCharCode(...plane.subarray(offset, offset + 8192));
    return { gray: btoa(bytes), png: canvas.toDataURL().split(",")[1] };
  }, { width, height });
  const pdf = makePdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 500 600] /Resources << /XObject << /Scan 4 0 R >> >> /Contents 5 0 R >>",
    stream(deflateSync(Buffer.from(gray, "base64")),
      `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode`),
    stream("q 500 0 0 600 0 0 cm /Scan Do Q"),
  ]);
  return { pdf, png: Buffer.from(png, "base64") };
}
