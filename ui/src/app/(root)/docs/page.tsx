import Link from "next/link";

export const metadata = { title: "DocNano — Documentation" };

export default function DocsPage() {
  return (
    <article className="mx-auto w-full max-w-3xl space-y-6 px-5 py-12 leading-relaxed">
      <h1 className="text-4xl font-semibold tracking-tight">Using DocNano</h1>
      <section id="documents" className="space-y-2">
        <h2 className="text-xl font-semibold">Documents</h2>
        <p>Choose a PDF, PNG, JPEG or WebP up to 50 MB. PDFs can contain up to 150 pages. Preview the first page and choose Parse document.</p>
        <p>DocNano reads embedded PDF text when available and runs OCR on scanned pages. Select Run OCR on every page for a PDF with incomplete embedded text. Prefer Latin handwriting for cursive or handwritten text.</p>
      </section>
      <p>After parsing, turn on Layout overlay to see the detected text boxes and table outlines on the image or first PDF page. Select Advanced layout before parsing to add PP-DocLayoutV4 region outlines and JSON coordinates. It downloads about 137 MB on first use. Table regions can appear even when no cells were recovered.</p>
      <section id="exports" className="space-y-2">
        <h2 className="text-xl font-semibold">Exports</h2>
        <p>Switch between Markdown, plain text and JSON after parsing. JSON contains page dimensions, source, bounding boxes and LaTeX for accepted formula candidates. Review reading order on complex pages.</p>
      </section>
      <section id="privacy" className="space-y-2">
        <h2 className="text-xl font-semibold">Privacy and browser support</h2>
        <p>PDF rendering and OCR run in your browser. Your files and results stay on your device. The site serves the app, PDF support assets and Pleias weights. The browser can cache the weights between visits.</p>
        <p>Use a current browser with WebAssembly and OffscreenCanvas. Native PDFs, scanned pages and images can preserve simple tables with visible row and column borders in Markdown and JSON. Borderless tables and merged cells can appear as text.</p>
      </section>
      <Link className="text-primary underline" href="/app">Open the parser</Link>
    </article>
  );
}
