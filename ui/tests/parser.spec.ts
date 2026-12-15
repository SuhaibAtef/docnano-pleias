import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { nativePdf, nativeTablePdf, scanFixtures } from "./fixtures";

test("renders and extracts a native PDF, then exports all three formats without loading OCR", async ({ page, context }) => {
  const models: string[] = [];
  context.on("request", request => { if (request.url().includes("/models/")) models.push(request.url()); });
  await page.goto("./app/");
  await page.locator("input[type=file]").setInputFiles({ name: "private.pdf", mimeType: "application/pdf", buffer: nativePdf() });
  await expect(page.getByAltText("First page preview")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Parse document" }).click();
  await expect(page.locator("pre")).toContainText("Native text stays on this device");
  for (const [format, extension] of [["Markdown", "md"], ["JSON", "json"], ["Text", "txt"]]) {
    await page.getByRole("button", { name: format, exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`private.${extension}`);
    const output = await readFile((await download.path())!, "utf8");
    expect(output).toContain("Native text stays on this device");
    if (format === "JSON") {
      expect(JSON.parse(output).pages[0]).toMatchObject({ number: 1, source: "pdf-text", width: 612, height: 792 });
    }
  }
  expect(models).toEqual([]);
});

test("extracts a ruled table from a native PDF without downloading OCR", async ({ page, context }) => {
  const models: string[] = [];
  context.on("request", request => { if (request.url().includes("/models/")) models.push(request.url()); });
  await page.goto("./app/");
  await page.locator("input[type=file]").setInputFiles({
    name: "inventory.pdf", mimeType: "application/pdf", buffer: nativeTablePdf(),
  });
  await page.getByRole("button", { name: "Parse document" }).click();
  const result = page.locator("pre");
  await expect(result).toContainText("| Item name | Count |");
  await expect(page.getByText("1 table detected.")).toBeVisible();
  await expect(page.getByAltText("First page preview")).toBeVisible();
  const toggle = page.getByRole("button", { name: "Layout overlay" });
  const overlay = page.getByRole("img", { name: "First page layout overlay" });
  await expect(overlay).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(overlay).toHaveAttribute("viewBox", "0 0 612 792");
  await expect(overlay.locator('g[aria-label="Detected text"] rect')).toHaveCount(7);
  await expect(overlay.locator('g[aria-label="Detected tables"] rect')).toHaveCount(1);
  await toggle.click();
  await expect(overlay).toHaveCount(0);
  await expect(result).toContainText("| Apples | Three |");
  await expect(result).toContainText("Inventory");
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  const parsed = JSON.parse((await result.textContent())!);
  expect(parsed.pages[0].source).toBe("pdf-text");
  expect(parsed.pages[0].tables.map((table: { rows: string[][] }) => table.rows))
    .toEqual([[["Item name", "Count"], ["Apples", "Three"], ["Pears", "Seven"]]]);
  expect(models).toEqual([]);
});

test("reads a scanned PDF with protected model assets and reuses the verified weights for an image", async ({ page, context }) => {
  const requests: { url: string; method: string; body: string | null }[] = [];
  context.on("request", request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
  await context.addCookies([{
    name: "test_preview_session", value: "valid", domain: "127.0.0.1", path: "/docnano-pleias/", httpOnly: true,
  }]);
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== "http://127.0.0.1:4173") return route.abort();
    if (url.pathname.includes("/runtime/models/")) {
      const cookies = await request.headerValue("cookie");
      if (!cookies?.split("; ").includes("test_preview_session=valid")) return route.fulfill({ status: 401 });
    }
    return route.continue();
  });
  await page.goto("./app/");
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(false);
  const fixtures = await scanFixtures(page);
  const input = page.locator("input[type=file]");
  await input.setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: fixtures.pdf });
  await expect(page.getByAltText("First page preview")).toBeVisible({ timeout: 15_000 });
  const modelResponse = page.waitForResponse(response => response.url().endsWith("/orient2_page.onnx"));
  await page.getByRole("button", { name: "Parse document" }).click();
  expect((await modelResponse).status()).toBe(200);
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  await expect(page.locator("pre")).toContainText("Text is recognized locally", { timeout: 60_000 });
  const output = JSON.parse((await page.locator("pre").textContent())!);
  expect(output.pages[0]).toMatchObject({ source: "pleias-ocr", width: 500, height: 600 });
  expect(output.pages[0].lines.length).toBeGreaterThanOrEqual(5);
  expect(requests.some(r => r.url.endsWith("/det.onnx"))).toBe(true);
  expect(requests.some(r => r.url.endsWith("/rec_base.onnx"))).toBe(true);
  expect(requests.some(r => r.url.endsWith(".wasm"))).toBe(true);
  const modelCount = requests.filter(r => r.url.includes("/models/")).length;
  await page.getByRole("button", { name: "Remove selected file" }).click();
  await input.setInputFiles({ name: "scan.png", mimeType: "image/png", buffer: fixtures.png });
  await expect(page.getByAltText("Image preview")).toBeVisible();
  await page.getByRole("button", { name: "Parse document" }).click();
  await expect(page.locator("pre")).toContainText("The total is forty two", { timeout: 45_000 });
  await page.getByRole("button", { name: "Layout overlay" }).click();
  const imageLayout = page.getByRole("img", { name: "Image layout overlay" });
  await expect(imageLayout).toHaveAttribute("viewBox", "0 0 1000 1200");
  await expect(imageLayout.locator('g[aria-label="Detected tables"] rect')).toHaveCount(0);
  await page.getByRole("button", { name: "Remove selected file" }).click();
  await expect(imageLayout).toHaveCount(0);
  expect(requests.filter(r => r.url.includes("/models/"))).toHaveLength(modelCount);
  const httpRequests = requests.filter(r => /^https?:/.test(r.url));
  expect(httpRequests.filter(r => !["GET", "HEAD"].includes(r.method) || r.body || !r.url.startsWith("http://127.0.0.1:4173/docnano-pleias/"))).toEqual([]);
});

test("shows validation errors, handles cancellation and recovers at mobile width", async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("./app/");
  const file = page.locator("input[type=file]");
  await file.setInputFiles({ name: "bad.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
  await expect(page.getByRole("alert").filter({ hasText: /.+/ })).toContainText("Choose a PDF");
  await file.setInputFiles({ name: "failed.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a PDF") });
  await page.getByRole("button", { name: "Parse document" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /.+/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Remove selected file" }).click();
  await file.setInputFiles({ name: "native.pdf", mimeType: "application/pdf", buffer: nativePdf() });
  await expect(page.getByAltText("First page preview")).toBeVisible({ timeout: 15_000 });
  const pattern = "**/runtime/document-worker.mjs";
  await context.route(pattern, () => {});
  await page.getByRole("button", { name: "Parse document" }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Processing cancelled.", { exact: false })).toBeVisible();
  await context.unrouteAll({ behavior: "ignoreErrors" });
  await page.getByRole("button", { name: "Parse document" }).click();
  await expect(page.locator("pre")).toContainText("Native text", { timeout: 15_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("reconstructs a ruled grid from OCR and exports it as a Markdown table", async ({ page }) => {
  await page.goto("./app/");
  await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 800;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1000, 800);
    ctx.fillStyle = "black";
    for (const x of [120, 500, 880]) ctx.fillRect(x, 180, 3, 360);
    for (const y of [180, 300, 420, 537]) ctx.fillRect(120, y, 763, 3);
    ctx.font = "38px sans-serif";
    [["Item", "Count"], ["Apples", "Three"], ["Pears", "Seven"]].forEach((row, i) => {
      row.forEach((text, col) => ctx.fillText(text, 155 + col * 380, 255 + i * 120));
    });
    const data = atob(canvas.toDataURL().split(",")[1]);
    const transfer = new DataTransfer();
    transfer.items.add(new File([Uint8Array.from(data, char => char.charCodeAt(0))], "counts.png", { type: "image/png" }));
    document.querySelector("input[type=file]")!.closest("label")!.parentElement!.dispatchEvent(
      new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }),
    );
  });
  await expect(page.getByAltText("Image preview")).toBeVisible();
  await page.getByRole("button", { name: "Parse document" }).click();
  await expect(page.locator("pre")).toContainText("| Apples | Three |", { timeout: 45_000 });
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  const output = JSON.parse((await page.locator("pre").textContent())!);
  expect(output.pages[0].tables[0].rows).toEqual([["Item", "Count"], ["Apples", "Three"], ["Pears", "Seven"]]);
});

test("recognizes a scanned formula with Pleias Math1D", async ({ page }) => {
  await page.goto("./app/");
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 700;
    canvas.height = 160;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "black";
    ctx.font = "62px serif";
    ctx.fillText("y = x² + 2x + 1", 90, 100);
    return canvas.toDataURL().split(",")[1];
  });
  await page.locator("input[type=file]").setInputFiles({ name: "formula.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  await page.getByRole("button", { name: "Parse document" }).click();
  await expect(page.locator("pre")).toContainText('"latex"', { timeout: 35_000 });
  const output = JSON.parse((await page.locator("pre").textContent())!);
  expect(output.pages[0].lines[0].latex.replaceAll(/\\mathrm\{([^}]+)\}/g, "$1")).toMatch(/y\s*=\s*x\^\{?2\}?\s*\+\s*2\s*x\s*\+\s*1/);
});

test("loads the real Latin handwriting specialist when preferred", async ({ page, context }) => {
  const handwritingModel = context.waitForEvent("request", request => request.url().endsWith("/rec_hw_latin.onnx"));
  await page.goto("./app/");
  await page.locator("input[type=file]").setInputFiles({
    name: "handwriting.png",
    mimeType: "image/png",
    buffer: await readFile(new URL("./assets/handwriting.png", import.meta.url)),
  });
  await page.getByRole("checkbox", { name: "Prefer Latin handwriting for OCR" }).check();
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  await page.getByRole("button", { name: "Parse document" }).click();
  await handwritingModel;
  await expect(page.locator("pre")).toContainText("handwritten hello", { timeout: 45_000 });
  expect(JSON.parse((await page.locator("pre").textContent())!).pages[0].lines[0].handwriting).toBe(true);
});

test("routes padded Arabic and Chinese lines to their dedicated Pleias recognizers", async ({ page, context }) => {
  await page.goto("./app/");
  for (const [name, model, expected] of [
    ["arabic", "rec_rtl.onnx", "مرحبا بالعالم"],
    ["chinese", "rec_cjk.onnx", "这是一个中文测试"],
  ]) {
    const weights = context.waitForEvent("request", request => request.url().endsWith(`/${model}`));
    await page.locator("input[type=file]").setInputFiles({
      name: `${name}.png`,
      mimeType: "image/png",
      buffer: await readFile(new URL(`./assets/${name}.png`, import.meta.url)),
    });
    await page.getByRole("button", { name: "Parse document" }).click();
    await weights;
    await expect(page.locator("pre")).toHaveText(expected, { timeout: 35_000 });
    await page.getByRole("button", { name: "Remove selected file" }).click();
  }
});

test("uses the optional PP-DocLayoutV4 model and exports its page regions", async ({ page, context }) => {
  const requests: string[] = [];
  context.on("request", request => { if (request.url().includes("/models/")) requests.push(request.url()); });
  await page.goto("./app/");
  await page.locator("input[type=file]").setInputFiles({
    name: "inventory.pdf", mimeType: "application/pdf", buffer: nativeTablePdf(),
  });
  const advanced = page.getByRole("checkbox", { name: /Advanced layout/ });
  await expect(advanced).not.toBeChecked();
  await advanced.check();
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  await page.getByRole("button", { name: "Parse document" }).click();
  const result = page.locator("pre");
  await expect(result).toContainText('"layoutRegions"', { timeout: 60_000 });
  const parsed = JSON.parse((await result.textContent())!).pages[0];
  expect(parsed.source).toBe("pdf-text");
  expect(parsed.tables).toHaveLength(1);
  expect(parsed.layoutRegions).toEqual(expect.arrayContaining([
    expect.objectContaining({ label: "table", confidence: expect.any(Number), polygon: expect.any(Array) }),
  ]));
  expect(requests).toHaveLength(9);
  expect(requests.every(url => url.startsWith("http://127.0.0.1:4173/docnano-pleias/runtime/models/") && url.includes("pp-doclayout-v4.onnx.part"))).toBe(true);
  await page.getByRole("button", { name: "Layout overlay" }).click();
  const overlay = page.getByRole("img", { name: "First page layout overlay" });
  await expect(overlay.locator('g[aria-label="Advanced layout regions"] polygon')).toHaveCount(parsed.layoutRegions.length);
  await expect(overlay.locator('g[aria-label="Detected tables"] rect')).toHaveCount(1);
});

test("keeps extracted text available if the optional layout model cannot download", async ({ page, context }) => {
  await context.route("**/pp-doclayout-v4.onnx.part0", route => route.fulfill({ status: 503 }));
  await page.goto("./app/");
  await page.locator("input[type=file]").setInputFiles({
    name: "native.pdf", mimeType: "application/pdf", buffer: nativePdf(),
  });
  await page.getByRole("checkbox", { name: /Advanced layout/ }).check();
  await page.getByRole("button", { name: "Parse document" }).click();
  await expect(page.getByText(/Advanced layout could not finish/)).toBeVisible();
  await expect(page.locator("pre")).toContainText("Native text stays on this device");
});
