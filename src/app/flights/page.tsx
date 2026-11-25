"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Plane, RefreshCw, RotateCcw } from "lucide-react";
import type { Flight, TimeSlot } from "@/types";
import { ApiError, searchFlightsApi } from "@/lib/api-client";
import {
  calculateDurationMinutes,
  formatDate,
  getTimeSlot,
} from "@/lib/utils";
import { SearchForm } from "@/components/flights/SearchForm";
import { FlightCard } from "@/components/flights/FlightCard";
import { FlightFilters } from "@/components/flights/FlightFilters";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";

const VALID_TIME_SLOTS: TimeSlot[] = [
  "morning",
  "afternoon",
  "evening",
  "night",
];

// Ye component loading state ke dauran 3 animated flight skeleton cards dikhata hai. Input: koi nahi. Output: skeleton list JSX.
function FlightsLoadingSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading flights">
      {[1, 2, 3].map((item) => (
        <Card key={item} padding="md" className="animate-pulse">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5 lg:w-44">
              <div className="h-11 w-11 rounded-xl bg-slate-200" />
              <div className="space-y-2">
                <div className="h-4 w-24 rounded bg-slate-200" />
                <div className="h-3 w-16 rounded bg-slate-100" />
              </div>
            </div>
            <div className="grid flex-1 grid-cols-3 gap-4">
              <div className="space-y-2">
                <div className="h-5 w-16 rounded bg-slate-200" />
                <div className="h-3 w-20 rounded bg-slate-100" />
              </div>
              <div className="h-5 rounded bg-slate-100" />
              <div className="space-y-2 text-right">
                <div className="ml-auto h-5 w-16 rounded bg-slate-200" />
                <div className="ml-auto h-3 w-20 rounded bg-slate-100" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 lg:w-56">
              <div className="h-6 w-20 rounded bg-slate-200" />
              <div className="h-10 w-20 rounded-xl bg-slate-200" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

// Ye inner component /api/flights se real flights fetch karke filters aur sorting apply karta hai. Input: URL searchParams. Output: flights search page JSX.
function FlightsPageContent() {
  const searchParams = useSearchParams();

  const from = (searchParams.get("from") ?? "").trim();
  const to = (searchParams.get("to") ?? "").trim();
  const date = (searchParams.get("date") ?? "").trim();
  const passengersRaw = Number(searchParams.get("passengers") ?? "1");
  const passengers =
    Number.isFinite(passengersRaw) && passengersRaw >= 1
      ? Math.min(9, Math.floor(passengersRaw))
      : 1;

  const airlinesParam = searchParams.get("airlines") ?? "";
  const selectedAirlines = useMemo(
    () => (airlinesParam ? airlinesParam.split(",").filter(Boolean) : []),
    [airlinesParam]
  );

  const timeSlotsParam = searchParams.get("timeSlots") ?? "";
  const selectedTimeSlots = useMemo(
    () =>
      timeSlotsParam
        ? timeSlotsParam
            .split(",")
            .filter((item): item is TimeSlot =>
              VALID_TIME_SLOTS.includes(item as TimeSlot)
            )
        : [],
    [timeSlotsParam]
  );

  const maxPriceRaw = Number(searchParams.get("maxPrice") ?? "0");
  const selectedSort = searchParams.get("sort") || "price-asc";

  const [flights, setFlights] = useState<Flight[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Route/date ya retry trigger par /api/flights se fresh results fetch karte hain
  useEffect(() => {
    let cancelled = false;
    searchFlightsApi({
      from: from || undefined,
      to: to || undefined,
      date: date || undefined,
    })
      .then((data) => {
        if (!cancelled) {
          setFlights(data.flights);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Flights load karne me network error aaya."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [from, to, date, reloadKey]);

  // Ye handler error aane par flights dubara fetch karne ke liye loading aur reloadKey update karta hai. Input: koi nahi. Output: void.
  function handleRetry() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  const maxAvailablePrice = useMemo(() => {
    if (flights.length === 0) return 15000;
    return Math.max(3000, ...flights.map((flight) => flight.price));
  }, [flights]);

  const selectedMaxPrice =
    Number.isFinite(maxPriceRaw) && maxPriceRaw > 0
      ? Math.min(maxAvailablePrice, maxPriceRaw)
      : maxAvailablePrice;

  const availableAirlines = useMemo(
    () => Array.from(new Set(flights.map((flight) => flight.airline))).sort(),
    [flights]
  );

  // Fetched flights par passenger count, airline, maxPrice, time slot aur sorting apply karte hain
  const filteredFlights = useMemo(() => {
    return flights
      .filter((flight) => {
        const matchesSeats = flight.seatsAvailable >= passengers;
        const matchesAirline =
          selectedAirlines.length === 0 ||
          selectedAirlines.includes(flight.airline);
        const matchesPrice = flight.price <= selectedMaxPrice;
        const matchesTime =
          selectedTimeSlots.length === 0 ||
          selectedTimeSlots.includes(getTimeSlot(flight.departureTime));
        return matchesSeats && matchesAirline && matchesPrice && matchesTime;
      })
      .sort((a, b) => {
        if (selectedSort === "price-desc") return b.price - a.price;
        if (selectedSort === "duration-asc") {
          return (
            calculateDurationMinutes(a.departureTime, a.arrivalTime) -
            calculateDurationMinutes(b.departureTime, b.arrivalTime)
          );
        }
        if (selectedSort === "time-asc") {
          return a.departureTime.localeCompare(b.departureTime);
        }
        return a.price - b.price;
      });
  }, [
    flights,
    passengers,
    selectedAirlines,
    selectedMaxPrice,
    selectedTimeSlots,
    selectedSort,
  ]);

  const routeLabel =
    from || to
      ? `${from || "Anywhere"} → ${to || "Anywhere"}`
      : "All Available Flights";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <SearchForm
          key={`${from}-${to}-${date}-${passengers}`}
          initialFrom={from}
          initialTo={to}
          initialDate={date}
          initialPassengers={passengers}
          compact
        />
      </div>

      <div className="mb-6 flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
            {routeLabel}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            {date ? `Departure on ${formatDate(date)} · ` : "All upcoming dates · "}
            {passengers} {passengers === 1 ? "Passenger" : "Passengers"}
          </p>
        </div>
        {!isLoading && !error && (
          <p className="text-sm font-semibold text-sky-700">
            {filteredFlights.length}{" "}
            {filteredFlights.length === 1 ? "flight found" : "flights found"}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <FlightFilters
            availableAirlines={availableAirlines}
            maxAvailablePrice={maxAvailablePrice}
            selectedAirlines={selectedAirlines}
            selectedTimeSlots={selectedTimeSlots}
            selectedMaxPrice={selectedMaxPrice}
            selectedSort={selectedSort}
          />
        </aside>

        <section className="space-y-4 lg:col-span-9" aria-label="Flight results">
          {isLoading ? (
            <FlightsLoadingSkeleton />
          ) : error ? (
            <Card padding="lg" className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Flights load nahi ho sakin
              </h2>
              <p className="mt-1 text-sm text-slate-500">{error}</p>
              <div className="mt-5">
                <Button variant="primary" size="sm" onClick={handleRetry}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            </Card>
          ) : filteredFlights.length === 0 ? (
            <EmptyState
              icon={<Plane className="h-7 w-7" aria-hidden="true" />}
              title="Koi flight nahi mili"
              description="Apne route, date ya filters ko thoda adjust karke dekhein taaki available flights dikh sakein."
              action={
                <Link
                  href="/flights"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Show All Flights
                </Link>
              }
            />
          ) : (
            filteredFlights.map((flight) => (
              <FlightCard
                key={flight.id}
                flight={flight}
                passengers={passengers}
                selectedDate={date || undefined}
              />
            ))
          )}
        </section>
      </div>
    </div>
  );
}

// Ye FlightsPage component FlightsPageContent ko Suspense boundary ke andar wrap karta hai. Input: koi nahi. Output: Flights page JSX.
export default function FlightsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-6xl justify-center px-4 py-16">
          <Spinner size="lg" label="Loading flights" />
        </div>
      }
    >
      <FlightsPageContent />
    </Suspense>
  );
}
