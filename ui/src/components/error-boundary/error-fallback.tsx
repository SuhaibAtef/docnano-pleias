"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { reportCaughtError } from "@/lib/report-caught-error";

type ErrorFallbackProps = {
  error: unknown;
  reset?: () => void;
};

/** Full-page fallback shown when a render error escapes a page or the app shell. */
export const ErrorFallback = ({ error, reset }: ErrorFallbackProps) => {
  useEffect(() => {
    reportCaughtError(error);
  }, [error]);

  const details =
    process.env.NODE_ENV !== "production" && error instanceof Error
      ? error.message
      : undefined;

  return (
    <div
      role="alert"
      className="flex min-h-screen items-center justify-center bg-background p-6"
    >
      <div className="w-full max-w-md text-center">
        <h1 className="mb-2 text-2xl font-semibold text-foreground">
          Something went wrong
        </h1>
        <p className="mb-6 text-muted-foreground">
          An unexpected error occurred. Please try again.
        </p>
        {details && (
          <pre className="mb-6 whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-left text-sm text-muted-foreground">
            {details}
          </pre>
        )}
        <div className="flex justify-center gap-3">
          {reset && <Button onClick={reset}>Try again</Button>}
          <Button variant="outline" asChild>
            <Link href="/">Back to home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
};
