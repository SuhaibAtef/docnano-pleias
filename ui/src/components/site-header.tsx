import Link from "next/link";
import { BookOpen, FileCode, LayoutDashboard } from "lucide-react";

export function SiteHeader() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-rule bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 md:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="DocNano home">
            <span className="flex size-7 items-center justify-center rounded-md bg-foreground font-mono text-[11px] font-medium text-background shadow-sm">
              dn
            </span>
            <span className="text-[15px] font-semibold tracking-tight">DocNano</span>
          </Link>
          <div className="flex items-center gap-4 md:gap-6">
            <nav aria-label="Main navigation" className="flex items-center gap-3 text-xs sm:text-[13px] md:gap-6">
              <Link href="/" className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground">
                <LayoutDashboard className="hidden size-3.5 sm:block" /> Overview
              </Link>
              <Link href="/#parser" className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground">
                <FileCode className="hidden size-3.5 sm:block" /> Parser
              </Link>
              <Link href="/docs" className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground">
                <BookOpen className="hidden size-3.5 sm:block" /> Docs
              </Link>
            </nav>
          </div>
        </div>
      </header>
    </>
  );
}
