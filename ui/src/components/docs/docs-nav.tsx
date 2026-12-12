"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type DocsNavProps = {
  items: { href: string; label: string }[];
};

function normalize(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

export function DocsNav({ items }: DocsNavProps) {
  const pathname = normalize(usePathname() ?? "");

  return (
    <>
      <nav aria-label="Documentation" className="hidden lg:block">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Documentation</p>
        <ul className="mt-4 space-y-0.5 border-l border-rule">
          {items.map((item) => {
            const active = normalize(item.href) === pathname;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "-ml-px block border-l-2 py-1.5 pl-3 text-[13px] transition-colors",
                    active
                      ? "border-primary font-medium text-foreground"
                      : "border-transparent text-muted-foreground hover:border-rule hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <nav aria-label="Documentation sections" className="-mx-5 overflow-x-auto border-b border-rule px-5 pb-3 lg:hidden">
        <ul className="flex w-max gap-2">
          {items.map((item) => {
            const active = normalize(item.href) === pathname;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex whitespace-nowrap rounded-sm border px-2.5 py-1.5 font-mono text-[11px] transition-colors",
                    active
                      ? "border-primary/30 bg-accent text-accent-foreground"
                      : "border-rule text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
