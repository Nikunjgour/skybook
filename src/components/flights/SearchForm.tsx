"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Calendar,
  MapPin,
  Search,
  Users,
} from "lucide-react";
import { POPULAR_CITIES, cn, getTodayDateString } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

interface SearchFormProps {
  initialFrom?: string;
  initialTo?: string;
  initialDate?: string;
  initialPassengers?: number;
  compact?: boolean;
}

const EMPTY_SUBSCRIBE = () => () => {};

// Ye helper SSR par empty string return karta hai taaki client minDate ke saath hydration mismatch na ho. Input: koi nahi. Output: empty string.
function getServerSnapshotDate(): string {
  return "";
}

// Ye SearchForm component responsive grid me origin, destination, date (no past dates) aur passengers ke saath /flights par search karta hai. Input: SearchFormProps. Output: search form JSX.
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

  // useSyncExternalStore se bina extra effect ke client par aaj ki minDate safely milti hai
  const minDate = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    getTodayDateString,
    getServerSnapshotDate
  );

  // Ye function From aur To cities ko aapas me swap karta hai. Input: koi nahi. Output: void.
  function handleSwapCities() {
    setFrom(to);
    setTo(from);
    setError(null);
  }

  // Ye function cities aur past date validate karke user ko /flights search results page par redirect karta hai. Input: FormEvent. Output: void.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedFrom = from.trim();
    const trimmedTo = to.trim();

    if (
      trimmedFrom &&
      trimmedTo &&
      trimmedFrom.toLowerCase() === trimmedTo.toLowerCase()
    ) {
      setError("Origin aur destination ek hi city nahi ho sakte.");
      return;
    }

    const today = minDate || getTodayDateString();
    if (date && date < today) {
      setError("Past date ke liye flight search nahi kar sakte.");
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
    setTimeout(() => setIsSubmitting(false), 350);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "w-full rounded-2xl border border-slate-200/90 bg-white shadow-lg shadow-slate-900/5",
        compact ? "p-4 sm:p-5" : "p-5 sm:p-6"
      )}
    >
      <datalist id="skybook-city-list">
        {POPULAR_CITIES.map((item) => (
          <option key={item.code} value={item.city}>
            {item.city} ({item.code})
          </option>
        ))}
      </datalist>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="grid min-w-0 grid-cols-1 gap-3 md:col-span-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-end lg:col-span-5">
          <div className="w-full min-w-0">
            <label
              htmlFor="search-from"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              From
            </label>
            <div className="flex h-12 w-full min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 transition-colors focus-within:border-sky-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-sky-500/20">
              <MapPin
                className="h-4 w-4 shrink-0 text-sky-600"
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
                className="h-full w-full min-w-0 bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-center md:h-12">
            <button
              type="button"
              onClick={handleSwapCities}
              aria-label="Swap origin and destination"
              title="Swap cities"
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="w-full min-w-0">
            <label
              htmlFor="search-to"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              To
            </label>
            <div className="flex h-12 w-full min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 transition-colors focus-within:border-sky-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-sky-500/20">
              <MapPin
                className="h-4 w-4 shrink-0 text-sky-600"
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
                className="h-full w-full min-w-0 bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="w-full min-w-0 md:col-span-1 lg:col-span-3">
          <label
            htmlFor="search-date"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Date
          </label>
          <div className="flex h-12 w-full min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 transition-colors focus-within:border-sky-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-sky-500/20">
            <Calendar
              className="h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="search-date"
              type="date"
              min={minDate || undefined}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (error) setError(null);
              }}
              className="h-full w-full min-w-0 bg-transparent text-sm font-medium text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="w-full min-w-0 md:col-span-1 lg:col-span-2">
          <label
            htmlFor="search-passengers"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Travelers
          </label>
          <div className="flex h-12 w-full min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/50 px-3 transition-colors focus-within:border-sky-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-sky-500/20">
            <Users
              className="h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <select
              id="search-passengers"
              value={passengers}
              onChange={(e) => setPassengers(Number(e.target.value))}
              className="h-full w-full min-w-0 cursor-pointer bg-transparent text-sm font-medium text-slate-900 focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6].map((count) => (
                <option key={count} value={count}>
                  {count} {count === 1 ? "Adult" : "Adults"}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="w-full min-w-0 md:col-span-2 lg:col-span-2">
          <Button
            type="submit"
            fullWidth
            isLoading={isSubmitting}
            className="h-12"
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
