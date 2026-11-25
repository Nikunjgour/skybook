import { Suspense } from "react";
import Link from "next/link";
import { Plane, RotateCcw } from "lucide-react";
import type { TimeSlot } from "@/types";
import { MOCK_FLIGHTS } from "@/lib/mock-data";
import { formatDate, getTimeSlot } from "@/lib/utils";
import { SearchForm } from "@/components/flights/SearchForm";
import { FlightCard } from "@/components/flights/FlightCard";
import { FlightFilters } from "@/components/flights/FlightFilters";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

interface FlightsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Ye helper query parameter ko single string me safely convert karta hai
function getParam(
  value: string | string[] | undefined
): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

const VALID_TIME_SLOTS: TimeSlot[] = [
  "morning",
  "afternoon",
  "evening",
  "night",
];

// Ye FlightsPage server component search query aur filters ke hisaab se matching flights dikhata hai
export default async function FlightsPage({ searchParams }: FlightsPageProps) {
  const params = await searchParams;

  const from = getParam(params.from).trim();
  const to = getParam(params.to).trim();
  const date = getParam(params.date).trim();
  const passengersRaw = Number(getParam(params.passengers));
  const passengers =
    Number.isFinite(passengersRaw) && passengersRaw >= 1
      ? Math.min(6, Math.floor(passengersRaw))
      : 1;

  const airlinesParam = getParam(params.airlines);
  const selectedAirlines = airlinesParam
    ? airlinesParam.split(",").filter(Boolean)
    : [];

  const timeSlotsParam = getParam(params.timeSlots);
  const selectedTimeSlots = timeSlotsParam
    ? (timeSlotsParam
        .split(",")
        .filter((item): item is TimeSlot =>
          VALID_TIME_SLOTS.includes(item as TimeSlot)
        ))
    : [];

  const maxAvailablePrice = Math.max(
    ...MOCK_FLIGHTS.map((flight) => flight.price)
  );
  const maxPriceParam = Number(getParam(params.maxPrice));
  const selectedMaxPrice =
    Number.isFinite(maxPriceParam) && maxPriceParam > 0
      ? Math.min(maxAvailablePrice, maxPriceParam)
      : maxAvailablePrice;

  const selectedSort = getParam(params.sort) || "price-asc";

  // Pehle route, date aur seats ke basis par base flights filter karte hain
  const routeFlights = MOCK_FLIGHTS.filter((flight) => {
    const matchesFrom =
      !from ||
      flight.from.toLowerCase().includes(from.toLowerCase()) ||
      flight.fromCode.toLowerCase() === from.toLowerCase();
    const matchesTo =
      !to ||
      flight.to.toLowerCase().includes(to.toLowerCase()) ||
      flight.toCode.toLowerCase() === to.toLowerCase();
    const matchesDate = !date || flight.date === date;
    const matchesSeats = flight.seatsAvailable >= passengers;
    return matchesFrom && matchesTo && matchesDate && matchesSeats;
  });

  const availableAirlines = Array.from(
    new Set(MOCK_FLIGHTS.map((flight) => flight.airline))
  ).sort();

  // Ab sidebar filters (airline, price, time slot) aur sorting apply karte hain
  const filteredFlights = routeFlights
    .filter((flight) => {
      const matchesAirline =
        selectedAirlines.length === 0 ||
        selectedAirlines.includes(flight.airline);
      const matchesPrice = flight.price <= selectedMaxPrice;
      const matchesTime =
        selectedTimeSlots.length === 0 ||
        selectedTimeSlots.includes(getTimeSlot(flight.departureTime));
      return matchesAirline && matchesPrice && matchesTime;
    })
    .sort((a, b) => {
      if (selectedSort === "price-desc") return b.price - a.price;
      if (selectedSort === "time-asc") {
        return a.departureTime.localeCompare(b.departureTime);
      }
      return a.price - b.price;
    });

  const routeLabel =
    from || to
      ? `${from || "Anywhere"} → ${to || "Anywhere"}`
      : "All Available Flights";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <SearchForm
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
        <p className="text-sm font-semibold text-sky-700">
          {filteredFlights.length}{" "}
          {filteredFlights.length === 1 ? "flight found" : "flights found"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <Suspense
            fallback={
              <Card padding="md" className="flex justify-center py-8">
                <Spinner label="Loading filters" />
              </Card>
            }
          >
            <FlightFilters
              availableAirlines={availableAirlines}
              maxAvailablePrice={maxAvailablePrice}
              selectedAirlines={selectedAirlines}
              selectedTimeSlots={selectedTimeSlots}
              selectedMaxPrice={selectedMaxPrice}
              selectedSort={selectedSort}
            />
          </Suspense>
        </aside>

        <section className="space-y-4 lg:col-span-9" aria-label="Flight results">
          {filteredFlights.length === 0 ? (
            <EmptyState
              icon={<Plane className="h-7 w-7" aria-hidden="true" />}
              title="No matching flights found"
              description="Try adjusting your search cities, removing the date filter, or resetting your airline and price filters."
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
              />
            ))
          )}
        </section>
      </div>
    </div>
  );
}
