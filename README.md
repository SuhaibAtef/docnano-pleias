# DocNano-Pleias

DocNano extracts text from native PDFs, scans and images directly in your browser. It uses PDF.js for embedded PDF text and Pleias-OCR for raster pages. Export Markdown, structured JSON or plain text.

[Open DocNano](https://suhaibatef.github.io/docnano-pleias/) · [Architecture](ARCHITECTURE.md) · [Privacy](PRIVACY.md) · [Licenses](LICENSE_AUDIT.md)

## Use the app

1. Choose or drop a PDF, PNG, JPEG or WebP up to 50 MB.
2. Preview the file, then select **Parse document**. For a PDF with an incomplete or incorrect embedded text layer, select **Run OCR on every page**.
3. Turn on **Layout overlay** to see detected text boxes and table outlines on the image or first PDF page. Review the output or switch formats. Use **Copy** or **Download** to save it.

Scanned pages load model weights from the same site. Those weights can be reused from the browser cache. Native PDFs with usable text bypass the OCR runtime. Desktop Chromium is the tested baseline. Use shorter documents on memory-constrained devices. PDF previews show the first page and PDFs are limited to 150 pages. **Advanced layout (PP-DocLayoutV4)** optionally finds page regions such as tables, headings and images. It downloads about 137 MB on first use and adds per-page inference time. Region polygons and scores are included in JSON and shown in the layout overlay.

DocNano exports positioned text lines in reading order. It can recover simple tables with visible row and column borders in native PDFs, scans and images. Markdown and JSON preserve the detected grid. Borderless tables and merged cells can appear as text. A detected table region in the overlay may have no extracted cells. JSON includes LaTeX for formula lines accepted by Math1D. The Latin handwriting option runs the dedicated handwriting recognizer on eligible lines. Review complex layouts and mathematical content against the source. Office documents require conversion to PDF before use. Password-protected PDFs need an unlocked copy.

## Development

The static build uses Node.js 24 and pnpm 11.25.0. CI runs these tasks from `ui/`.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm run licenses
NEXT_PUBLIC_BASE_PATH=/docnano-pleias pnpm build
NEXT_PUBLIC_BASE_PATH=/docnano-pleias pnpm validate
pnpm exec playwright install --with-deps chromium
pnpm test:e2e
```

The build fetches and verifies pinned public weights. The deployed artifact is `ui/out`. GitHub Actions deploys validated builds from `main` to the repository's GitHub Pages site.

## Verification

The static export and the pinned model/configuration assets were validated. Cloud Chromium runs end-to-end tests for native PDF extraction, scanned PDF and image OCR, all export formats, model cache reuse, network privacy, mobile cancellation and recovery, native PDF and scanned-image tables, PP-DocLayoutV4 regions and fallback on a failed layout download, LaTeX, Latin handwriting, and Arabic and Chinese script routing. Five unit tests passed. The dependency license check reviewed 158 production entries. The production registry audit reported no known vulnerabilities at the time of review.

## Attribution

Based on [DocNano by afizs](https://github.com/afizs/docnano), under the preserved Apache-2.0 license. Uses [Pleias-OCR](https://huggingface.co/PleIAs/Pleias-OCR), [PDF.js](https://github.com/mozilla/pdf.js) and [ONNX Runtime Web](https://onnxruntime.ai/). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
