import type { Metadata } from "next";
import { HomeContent } from "@/components/home-content";
import { fallbackLng } from "@/i18n/util";

export const metadata: Metadata = {
  title: "DocNano - Local document parsing to Markdown, JSON and text",
  description:
    "Parse PDFs, images and Office files into Markdown, JSON or plain text with layout and table recovery. Runs locally on the CPU with LiteParse and OCRia-nano-1.5.",
};

export default function HomePage() {
  return <HomeContent lang={fallbackLng} />;
}
