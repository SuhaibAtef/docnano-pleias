export function DocPageHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <header className="border-b border-rule pb-8">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        DocNano · Documentation
      </p>
      <h1 className="mt-3 text-[30px] font-semibold tracking-tight md:text-[36px]">{title}</h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{lead}</p>
    </header>
  );
}
