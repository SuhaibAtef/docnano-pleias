import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { I18nProvider } from "@/i18n/provider";
import { getDictionary } from "@/i18n/server";

export async function SiteLayout({ lang, children }: { lang: string; children: ReactNode }) {
  const dictionary = await getDictionary(lang);
  return (
    <I18nProvider lang={lang} dictionary={dictionary}>
      <Providers>
        <SiteHeader lang={lang} />
        <main id="main" className="flex flex-1 flex-col">
          {children}
        </main>
        <SiteFooter lang={lang} />
      </Providers>
    </I18nProvider>
  );
}
