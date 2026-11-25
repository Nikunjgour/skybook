"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Calendar,
  MapPin,
  Search,
  Users,
} from "lucide-react";
import { POPULAR_CITIES } from "@/lib/mock-data";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface SearchFormProps {
  initialFrom?: string;
  initialTo?: string;
  initialDate?: string;
  initialPassengers?: number;
  compact?: boolean;
}

// Ye SearchForm component origin, destination, date aur passengers ke saath flight search handle karta hai
export function SearchForm({
  initialFrom = "",
  initialTo = "",
  initialDate = "",
  initialPassengers = 1,
  compact = false,
}: SearchFormProps) {
  const router = useRouter();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [date, setDate] = useState(initialDate);
  const [passengers, setPassengers] = useState(initialPassengers);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Ye function From aur To cities ko aapas me swap karta hai
  function handleSwapCities() {
    setFrom(to);
    setTo(from);
    setError(null);
  }

  // Ye function form validate karke user ko /flights search results page par bhejta hai
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedFrom = from.trim();
    const trimmedTo = to.trim();

    if (
      trimmedFrom &&
      trimmedTo &&
      trimmedFrom.toLowerCase() === trimmedTo.toLowerCase()
    ) {
      setError("Origin and destination cannot be the same city.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    const params = new URLSearchParams();
    if (trimmedFrom) params.set("from", trimmedFrom);
    if (trimmedTo) params.set("to", trimmedTo);
    if (date) params.set("date", date);
    if (passengers > 1) params.set("passengers", String(passengers));

    const query = params.toString();
    router.push(query ? `/flights?${query}` : "/flights");
    // Client navigation ke baad button state reset karne ke liye
    setTimeout(() => setIsSubmitting(false), 400);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "rounded-2xl border border-slate-200/90 bg-white shadow-lg shadow-slate-900/5",
        compact ? "p-4" : "p-5 sm:p-6"
      )}
    >
      <datalist id="skybook-city-list">
        {POPULAR_CITIES.map((item) => (
          <option key={item.code} value={item.city}>
            {item.city} ({item.code})
          </option>
        ))}
      </datalist>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
        <div className="md:col-span-3">
          <label
            htmlFor="search-from"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            From
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-600"
              aria-hidden="true"
            />
            <input
              id="search-from"
              type="text"
              list="skybook-city-list"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Delhi"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        <div className="flex justify-center md:col-span-1">
          <button
            type="button"
            onClick={handleSwapCities}
            aria-label="Swap origin and destination"
            title="Swap cities"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 md:mb-0.5"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="search-to"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            To
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-600"
              aria-hidden="true"
            />
            <input
              id="search-to"
              type="text"
              list="skybook-city-list"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Mumbai"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:col-span-3">
          <div>
            <label
              htmlFor="search-date"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Date
            </label>
            <div className="relative">
              <Calendar
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="search-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-2.5 text-sm font-medium text-slate-900 transition-colors focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="search-passengers"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Travelers
            </label>
            <div className="relative">
              <Users
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <select
                id="search-passengers"
                value={passengers}
                onChange={(e) => setPassengers(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3 text-sm font-medium text-slate-900 transition-colors focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              >
                {[1, 2, 3, 4, 5, 6].map((count) => (
                  <option key={count} value={count}>
                    {count} {count === 1 ? "Adult" : "Adults"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="md:col-span-2">
          <Button
            type="submit"
            fullWidth
            isLoading={isSubmitting}
            className="h-11"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Search
          </Button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700"
        >
          {error}
        </p>
      )}
    </form>
  );
}
