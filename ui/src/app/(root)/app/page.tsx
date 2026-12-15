import type { Metadata } from "next";
import { ParserApp } from "@/components/docnano/parser-app";

export const metadata: Metadata = {
  title: "DocNano — Document parser",
  description: "Extract text from PDFs and images on your device.",
};

export default function AppPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12 md:px-6 lg:py-16">
      <h1 className="text-4xl font-semibold tracking-tight">Document parser</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
        Choose a PDF or image to extract its text. Your files stay in your browser. The first scan downloads recognition models.
      </p>
      <ParserApp />
    </div>
  );
}
