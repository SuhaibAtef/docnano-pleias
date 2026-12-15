import assert from "node:assert/strict";
import { test } from "node:test";
import { formatResult, resultFileName, type Line, type ParsedDocument } from "../src/lib/docnano/parse-client";
import { decodeCtc, logicalRtl } from "../src/worker/ctc";
import { readingOrder } from "../src/worker/layout";
import { decodeDetections, quarterTurns, stripBounds, type Raster } from "../src/worker/pixels";

test("greedy CTC honors the length, blanks and repeated tokens", () => {
  const ids = [2, 2, 0, 2, 1, 3, 3, 2];
  const scores = new Float32Array(ids.flatMap(id => [0, 1, 2, 3].map(i => i === id ? 9 : -9)));
  assert.equal(decodeCtc(scores, 7, 4, ["a", "b"]).text, "aab");
  assert.equal(logicalRtl("123 ابحرم"), "مرحبا 123");
});

test("decodes stride-two connected line components and ignores isolated noise", () => {
  const image: Raster = { width: 16, height: 12, data: new Uint8Array(192) };
  const core = new Float32Array(48).fill(-1);
  for (const i of [10, 11, 12, 13, 40]) core[i] = 1;
  const lines = decodeDetections(core, new Float32Array(96).fill(1), 8, image, 1);
  assert.equal(lines.length, 1);
  assert.deepEqual(lines[0].box, [3.4, 1, 12.6, 5]);
});

test("rotates portrait rasters counterclockwise", () => {
  const image = { width: 2, height: 3, data: Uint8Array.of(1, 2, 3, 4, 5, 6) };
  assert.deepEqual([...quarterTurns(image, 1).data], [2, 4, 6, 1, 3, 5]);
  assert.deepEqual(quarterTurns(quarterTurns(image, 1), 3), image);
});

test("orders separated columns and validates the export schema and escaping", () => {
  const line = (text: string, x: number, y: number): Line => ({ text, box: [x, y, x + 20, y + 10] });
  const ordered = readingOrder([line("c", 80, 5), line("b", 5, 20), line("d", 80, 20), line("a", 5, 5)], 120);
  assert.deepEqual(ordered.map(x => x.text), ["a", "b", "c", "d"]);
  const doc: ParsedDocument = { elapsedMs: 20,
    pages: [{ number: 1, source: "pdf-text", width: 100, height: 200, lines: [line("<x> *1*", 0, 0)] }] };
  assert.equal(formatResult(doc, "markdown").text, "\\<x\\> \\*1\\*");
  assert.equal(formatResult(doc, "text").text, "<x> *1*");
  assert.deepEqual(JSON.parse(formatResult(doc, "json").text), { version: 1, pages: doc.pages });
  assert.equal(resultFileName("report.2026.pdf", "markdown"), "report.2026.md");
});

test("crops padded single lines and skips a blank raster", () => {
  const image = { width: 20, height: 10, data: new Uint8Array(200).fill(255) };
  assert.equal(stripBounds(image), null);
  for (let y = 3; y < 7; y++) image.data.fill(0, y * 20 + 8, y * 20 + 13);
  assert.deepEqual(stripBounds(image), [7, 2, 14, 8]);
});
