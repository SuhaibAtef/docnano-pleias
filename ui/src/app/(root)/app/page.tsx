import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { ParserApp } from "@/components/docnano/parser-app";

export const metadata: Metadata = {
  title: "DocNano - Parse a document locally",
  description:
    "Upload a PDF, image or Office file to the local DocNano server and read the Markdown, JSON or plain text it returns. Nothing leaves your machine.",
};

export default function AppPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12 md:px-6 lg:py-16">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-primary">App</p>
      <h1 className="mt-3 text-[32px] font-semibold tracking-[-0.025em] md:text-[42px]">Parse your own document.</h1>
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
        Drop in a PDF, image or Office file and read the Markdown, JSON or text that comes back. Parsing runs in the
        DocNano server on this machine.
      </p>
      <div className="mt-5 flex items-start gap-2.5 rounded-md border border-primary/20 bg-accent/60 px-3.5 py-2.5">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="text-[12px] leading-relaxed text-accent-foreground">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em]">Local</span> — start the server with{" "}
          <code className="font-mono">uv run docnano-ui</code>. Files go to 127.0.0.1 only and are deleted after parsing.
        </p>
      </div>
      <ParserApp />
    </div>
  );
}
