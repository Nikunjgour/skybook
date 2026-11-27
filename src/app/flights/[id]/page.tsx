"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { notFound, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Calendar, RefreshCw } from "lucide-react";
import type { Flight } from "@/types";
import { ApiError, getFlightByIdApi } from "@/lib/api-client";
import {
  formatDate,
  formatOperatingDays,
  getClientOperatingDates,
} from "@/lib/utils";
import { FlightDetails } from "@/components/flights/FlightDetails";
import { BookingForm } from "@/components/bookings/BookingForm";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

interface FlightDetailPageProps {
  params: Promise<{ id: string }>;
}

// Ye inner component /api/flights/[id] se flight aur date-wise availability fetch karke FlightDetails, daily travel date picker aur BookingForm render karta hai. Input: flight id string. Output: flight detail JSX.
function FlightDetailContent({ id }: { id: string }) {
  const searchParams = useSearchParams();

  const dateParam = (searchParams.get("date") ?? "").trim();
  const passengersRaw = Number(searchParams.get("passengers") ?? "1");
  const initialSeats =
    Number.isFinite(passengersRaw) && passengersRaw >= 1
      ? Math.min(9, Math.floor(passengersRaw))
      : 1;

  const [flight, setFlight] = useState<Flight | null>(null);
  const [runsOnSelectedDate, setRunsOnSelectedDate] = useState(true);
  const [selectedDateOverride, setSelectedDateOverride] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingDate, setIsCheckingDate] = useState(false);
  const [isNotFound, setIsNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const requestedDate = selectedDateOverride || dateParam;

  // Flight ID, chuni hui travel date ya retry trigger badalne par /api/flights/[id] se live seats fetch karte hain
  useEffect(() => {
    let cancelled = false;
    getFlightByIdApi(id, requestedDate || undefined)
      .then((data) => {
        if (!cancelled) {
          setFlight(data.flight);
          setRunsOnSelectedDate(data.runsOnSelectedDate);
          setError(null);
          setIsNotFound(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          if (
            err instanceof ApiError &&
            (err.status === 404 || err.status === 400)
          ) {
            setIsNotFound(true);
          } else if (err instanceof ApiError) {
            setError(err.message);
          } else {
            setError("Network error while loading flight details.");
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
          setIsCheckingDate(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, requestedDate, reloadKey]);

  // Ye handler error aane par flight detail dubara fetch karne ke liye state reset karta hai. Input: koi nahi. Output: void.
  function handleRetry() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  // Ye handler Daily flight ke travel date dropdown badalne par nayi date set karke seat availability refresh trigger karta hai. Input: date string. Output: void.
  function handleDateChange(newDate: string) {
    setIsCheckingDate(true);
    setSelectedDateOverride(newDate);
  }

  if (isNotFound) {
    notFound();
  }

  const activeTravelDate =
    requestedDate || flight?.displayDate || flight?.date || "";
  const isDailyFlight = flight?.scheduleType === "daily";
  const operatingDateOptions = isDailyFlight
    ? getClientOperatingDates(flight.operatingDays ?? [], 60, 60)
    : [];
  const hasCurrentInOptions =
    Boolean(activeTravelDate) &&
    operatingDateOptions.includes(activeTravelDate);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          href="/flights"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-sky-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Flights
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card padding="lg" className="animate-pulse space-y-5 lg:col-span-7">
            <div className="h-12 w-56 rounded-xl bg-slate-200" />
            <div className="h-28 w-full rounded-2xl bg-slate-100" />
            <div className="h-24 w-full rounded-2xl bg-slate-100" />
          </Card>
          <Card padding="lg" className="animate-pulse space-y-4 lg:col-span-5">
            <div className="h-8 w-48 rounded bg-slate-200" />
            <div className="h-11 w-full rounded-xl bg-slate-100" />
            <div className="h-28 w-full rounded-xl bg-slate-100" />
            <div className="h-12 w-full rounded-xl bg-slate-200" />
          </Card>
        </div>
      ) : error || !flight ? (
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Unable to load flight details
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {error ?? "Flight schedule is unavailable."}
          </p>
          <div className="mt-5">
            <Button variant="primary" size="sm" onClick={handleRetry}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <FlightDetails
              flight={flight}
              selectedDate={activeTravelDate}
              runsOnSelectedDate={runsOnSelectedDate}
            />
          </div>
          <div className="space-y-4 lg:col-span-5">
            {isDailyFlight && (
              <Card padding="md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="flight-travel-date"
                    className="flex items-center gap-1.5 text-sm font-bold text-slate-900"
                  >
                    <Calendar
                      className="h-4 w-4 text-sky-600"
                      aria-hidden="true"
                    />
                    Select Travel Date
                  </label>
                  <Badge variant="sky">
                    {formatOperatingDays(flight.operatingDays)}
                  </Badge>
                </div>

                <select
                  id="flight-travel-date"
                  value={activeTravelDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="mt-3 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                >
                  {activeTravelDate && !hasCurrentInOptions && (
                    <option value={activeTravelDate}>
                      {formatDate(activeTravelDate)} (Not operating)
                    </option>
                  )}
                  {operatingDateOptions.map((optionDate) => (
                    <option key={optionDate} value={optionDate}>
                      {formatDate(optionDate)}
                    </option>
                  ))}
                </select>

                <p className="mt-2 text-xs text-slate-500">
                  {isCheckingDate
                    ? "Checking seat availability for the selected date..."
                    : runsOnSelectedDate
                      ? `${flight.seatsAvailable} ${flight.seatsAvailable === 1 ? "seat" : "seats"} available on ${formatDate(activeTravelDate)}.`
                      : "This flight does not operate on the selected date. Please pick an operating date above."}
                </p>
              </Card>
            )}

            <BookingForm
              flight={flight}
              travelDate={activeTravelDate}
              runsOnSelectedDate={runsOnSelectedDate}
              isCheckingDate={isCheckingDate}
              initialSeats={initialSeats}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// Ye FlightDetailPage route param unwrap karke FlightDetailContent ko Suspense boundary me render karta hai. Input: params Promise<{ id }>. Output: flight detail page JSX.
export default function FlightDetailPage({ params }: FlightDetailPageProps) {
  const { id } = use(params);

  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-6xl justify-center px-4 py-16">
          <Spinner size="lg" label="Loading flight details" />
        </div>
      }
    >
      <FlightDetailContent id={id} />
    </Suspense>
  );
}
