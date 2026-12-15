import Link from "next/link";
import { ArrowRight, FileText, ScanLine, ShieldCheck } from "lucide-react";
import { ParserApp } from "@/components/docnano/parser-app";

export function HomeContent() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-20 md:px-6">
      <section className="grid gap-10 border-b border-rule py-14 md:grid-cols-[1.35fr_0.65fr] md:items-end md:py-20">
        <div>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-[-0.04em] sm:text-5xl lg:text-6xl">Turn documents into usable text.</h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
            Extract text from PDFs and images with Pleias-OCR, then export it as Markdown, JSON or plain text. Your browser does the processing.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Link href="/#parser" className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">
              Open parser <ArrowRight className="size-4" />
            </Link>
            <Link href="/docs" className="text-sm text-muted-foreground underline-offset-4 hover:underline">Read the documentation</Link>
          </div>
        </div>
        <ul className="grid gap-3 rounded-md border border-rule bg-card p-5 text-sm">
          <li className="flex items-center gap-3"><FileText className="size-4 text-primary" /> Keep native PDF text</li>
          <li className="flex items-center gap-3"><ScanLine className="size-4 text-primary" /> Recognize text in scans and photos</li>
          <li className="flex items-center gap-3"><ShieldCheck className="size-4 text-primary" /> Process files on your device</li>
        </ul>
      </section>
      <section id="parser" className="scroll-mt-20 pt-10" aria-labelledby="parser-title">
        <h2 id="parser-title" className="text-2xl font-semibold tracking-tight">Document parser</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          The first scan downloads recognition models. Later scans can reuse the browser cache. A current desktop browser works best for long or high-resolution documents.
        </p>
        <ParserApp />
      </section>
    </div>
  );
}
