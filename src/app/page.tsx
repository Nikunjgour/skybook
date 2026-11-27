import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  MapPin,
  PlaneTakeoff,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { POPULAR_DESTINATIONS, formatPrice } from "@/lib/utils";
import { SearchForm } from "@/components/flights/SearchForm";
import { AiChatWidget } from "@/components/ai/AiChatWidget";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export const metadata: Metadata = {
  title: "SkyBook — Book Flight Tickets Online",
  description:
    "Search daily and special flights, compare transparent fares, and confirm your seat in seconds on SkyBook.",
};

// Ye HomePage server component hero banner, overlapping search form aur popular destination cards dikhata hai. Input: koi nahi. Output: Home page JSX.
export default function HomePage() {
  return (
    <div>
      <section className="relative pb-32 pt-14 text-white sm:pb-36 sm:pt-20">
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 bg-gradient-to-br from-sky-700 via-sky-600 to-blue-700"
        />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Zero Convenience Fees · Instant Ticket View
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
              Book your next flight in seconds.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-sky-100 sm:text-lg">
              Compare schedules, pick your favorite airline, and lock in your
              seat instantly with transparent fares.
            </p>
          </div>
        </div>
      </section>

      <section className="relative z-20 mx-auto -mt-16 max-w-6xl px-4 sm:px-6 lg:px-8">
        <SearchForm />
      </section>

      <section className="mx-auto mt-12 max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card padding="sm" className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <PlaneTakeoff className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">16+ Key Routes</p>
              <p className="text-xs text-slate-500">
                Top Indian metro &amp; leisure hubs
              </p>
            </div>
          </Card>

          <Card padding="sm" className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Transparent Fares
              </p>
              <p className="text-xs text-slate-500">
                No hidden checkout surprises
              </p>
            </div>
          </Card>

          <Card padding="sm" className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                1-Click Confirmation
              </p>
              <p className="text-xs text-slate-500">
                Instant boarding pass summary
              </p>
            </div>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">
              Popular Destinations
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              Explore trending flight routes
            </h2>
          </div>
          <Link
            href="/flights"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-600 transition-colors hover:text-sky-700"
          >
            View all flights
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_DESTINATIONS.map((dest) => (
            <Link
              key={dest.code}
              href={`/flights?from=${encodeURIComponent(dest.fromCity)}&to=${encodeURIComponent(dest.city)}`}
              className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <Card hoverable padding="md" className="h-full">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <MapPin
                        className="h-4 w-4 text-sky-600"
                        aria-hidden="true"
                      />
                      <h3 className="text-lg font-bold text-slate-900 transition-colors group-hover:text-sky-600">
                        {dest.city}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      From {dest.fromCity} · {dest.flightCount}{" "}
                      {dest.flightCount === 1 ? "flight" : "flights"}
                    </p>
                  </div>
                  <Badge variant="sky">{dest.code}</Badge>
                </div>

                <p className="mt-4 text-sm text-slate-600">{dest.tagline}</p>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                      Starting from
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      {formatPrice(dest.startingPrice)}
                    </p>
                  </div>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 transition-colors group-hover:bg-sky-600 group-hover:text-white">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <AiChatWidget />
    </div>
  );
}
