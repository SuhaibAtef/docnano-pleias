import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function DocSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="mt-12 border-t border-rule pt-8 text-[20px] font-semibold tracking-tight first:mt-0 first:border-0 first:pt-0">
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-[14.5px] leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

export function P({ children }: { children: ReactNode }) {
  return <p className="text-[14.5px] leading-relaxed text-muted-foreground">{children}</p>;
}

export function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-sm border border-rule bg-secondary px-1 py-0.5 font-mono text-[0.86em] text-foreground">
      {children}
    </code>
  );
}

export function UL({ items }: { items: ReactNode[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2.5">
          <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-primary/60" />
          <span className="text-[14.5px] leading-relaxed text-muted-foreground">{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function DocTable({
  head,
  rows,
  caption,
}: {
  head: string[];
  rows: ReactNode[][];
  caption?: string;
}) {
  return (
    <figure className="not-prose">
      <div className="overflow-x-auto rounded-md border border-rule bg-card">
        <table className="w-full min-w-[480px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-rule bg-secondary/60">
              {head.map((cell) => (
                <th key={cell} className="px-3.5 py-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b border-rule last:border-0">
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className={cn("px-3.5 py-2.5 align-top", cellIndex === 0 ? "text-foreground" : "text-muted-foreground")}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {caption && <figcaption className="mt-2 text-[12px] text-muted-foreground">{caption}</figcaption>}
    </figure>
  );
}

export function Callout({
  tone = "note",
  title,
  children,
}: {
  tone?: "note" | "warn";
  title: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-md border p-4",
        tone === "warn" ? "border-destructive/30 bg-destructive/5" : "border-rule bg-secondary/50",
      )}
    >
      <p className={cn("font-mono text-[10px] uppercase tracking-[0.16em]", tone === "warn" ? "text-destructive" : "text-primary")}>
        {title}
      </p>
      <div className="mt-2 space-y-2 text-[13.5px] leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

export function DefinitionList({ items }: { items: { term: ReactNode; detail: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-rule rounded-md border border-rule bg-card">
      {items.map((item, index) => (
        <div key={index} className="grid gap-1 px-4 py-3 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-4">
          <dt className="font-mono text-[12px] text-foreground">{item.term}</dt>
          <dd className="text-[13.5px] leading-relaxed text-muted-foreground">{item.detail}</dd>
        </div>
      ))}
    </dl>
  );
}
