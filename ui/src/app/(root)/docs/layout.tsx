import type { ReactNode } from "react";
import { DocsNav } from "@/components/docs/docs-nav";
import { fallbackLng, languagePath } from "@/i18n/util";
import { docsNav } from "@/lib/docnano/docs-nav";

export default function DocsLayout({ children }: { children: ReactNode }) {
  const items = docsNav.map((item) => ({
    href: languagePath(fallbackLng, item.path),
    label: item.label,
  }));

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 md:px-6 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-14 lg:py-14">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <DocsNav items={items} />
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
