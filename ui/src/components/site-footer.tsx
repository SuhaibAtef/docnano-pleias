import Link from "next/link";

export function SiteFooter() {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return (
    <footer className="border-t border-rule text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 md:px-6">
        <p>DocNano · Browser-native document parsing</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/docs#privacy" className="hover:text-foreground">Privacy</Link>
          <a href="https://github.com/afizs/docnano" className="hover:text-foreground">Upstream DocNano</a>
          <a href="https://huggingface.co/PleIAs/Pleias-OCR" className="hover:text-foreground">Pleias-OCR</a>
          <a href={`${basePath}/runtime/THIRD_PARTY_NOTICES.md`} className="hover:text-foreground">Licenses</a>
        </div>
      </div>
    </footer>
  );
}
