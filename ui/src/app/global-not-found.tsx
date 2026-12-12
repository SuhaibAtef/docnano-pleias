import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "404 - Not Found",
  robots: { index: false, follow: true },
};

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <main className="flex min-h-screen items-center justify-center bg-background px-6">
          <div className="text-center">
            <h1 className="mb-4 text-4xl font-bold tracking-tight">404</h1>
            <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
            <Link href="/" className="text-primary underline hover:text-primary/80">
              Return to Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
