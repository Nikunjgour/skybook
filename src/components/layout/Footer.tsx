import Link from "next/link";
import { Plane } from "lucide-react";

// Ye Footer component brand summary, navigation links aur copyright bar dikhata hai. Input: koi nahi. Output: footer JSX.
export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-600 text-white">
                <Plane className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Sky<span className="text-sky-600">Book</span>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-500">
              Fast, transparent flight ticket booking across India. Search
              routes, compare fares, and confirm seats in seconds.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/" className="transition-colors hover:text-sky-600">
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/flights"
                  className="transition-colors hover:text-sky-600"
                >
                  Browse Flights
                </Link>
              </li>
              <li>
                <Link
                  href="/bookings"
                  className="transition-colors hover:text-sky-600"
                >
                  My Bookings
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Account
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link
                  href="/login"
                  className="transition-colors hover:text-sky-600"
                >
                  Login
                </Link>
              </li>
              <li>
                <Link
                  href="/signup"
                  className="transition-colors hover:text-sky-600"
                >
                  Create Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} SkyBook. All rights reserved.</p>
          <p>Transparent fares · Instant seat confirmation</p>
        </div>
      </div>
    </footer>
  );
}
