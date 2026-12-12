"use client";

import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type CodeBlockProps = {
  code: string;
  label?: string;
  className?: string;
  children?: ReactNode;
};

/** Dark command surface with a copy action; the code text is server-rendered. */
export function CodeBlock({ code, label, className, children }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={cn("overflow-hidden rounded-md border border-code bg-code text-code-foreground", className)}>
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-code-muted">{label ?? "shell"}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-sm px-1.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-code-muted transition-colors hover:text-code-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          aria-label={copied ? "Copied" : "Copy code"}
        >
          {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-4 text-[12.5px] leading-relaxed">
        <code className="font-mono">{children ?? code}</code>
      </pre>
    </div>
  );
}
