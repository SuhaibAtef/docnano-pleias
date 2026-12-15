import type { Metadata } from "next";
import { HomeContent } from "@/components/home-content";

export const metadata: Metadata = {
  title: "DocNano - Local document parsing to Markdown, JSON and text",
  description:
    "Extract text from PDFs and images on your device with Pleias-OCR. Export Markdown, JSON or plain text.",
};

export default function HomePage() {
  return <HomeContent />;
}
