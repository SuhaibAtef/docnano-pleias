import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import { SiteLayout } from "@/components/site-layout";
import { fontVariables } from "@/lib/fonts";

export const metadata: Metadata = {
  title: "DocNano - Fast & Local Document Parser",
  description:
    "Extract text from PDFs and images on your device with Pleias-OCR. Export Markdown, JSON or plain text.",
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/favicon.ico` },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className={`${fontVariables} flex min-h-screen flex-col font-sans`}>
        <SiteLayout>{children}</SiteLayout>
      </body>
    </html>
  );
}
