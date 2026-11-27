"use client";

import Link from "next/link";
import { AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

// Ye global ErrorBoundary page runtime errors ko clean retry UI aur Home navigation ke saath handle karta hai. Input: error aur reset callback. Output: fallback card JSX.
export default function GlobalError({ error, reset }: ErrorBoundaryProps) {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center px-4 py-16">
      <Card padding="lg" className="w-full text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertCircle className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {error.message || "An unexpected error occurred while loading this page."}
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button variant="primary" onClick={reset}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try Again
          </Button>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </Link>
        </div>
      </Card>
    </div>
  );
}
