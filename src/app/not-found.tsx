import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { Card } from "@/components/ui/Card";

// Ye NotFound page jab koi invalid route ya missing flight/booking ID khule tab 404 UI dikhata hai. Input: koi nahi. Output: centered 404 Card JSX.
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center px-4 py-16">
      <Card className="w-full text-center" padding="lg">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">
          404 — Page Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Looks like this flight route does not exist
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          The page or flight you are looking for may have been moved or does not
          exist in our schedule.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </Link>
          <Link
            href="/flights"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Browse All Flights
          </Link>
        </div>
      </Card>
    </div>
  );
}
