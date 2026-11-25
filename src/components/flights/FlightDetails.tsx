import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Luggage,
  Plane,
  ShieldCheck,
} from "lucide-react";
import type { Flight } from "@/types";
import {
  calculateDuration,
  formatDate,
  formatOperatingDays,
  formatPrice,
  formatTime,
} from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface FlightDetailsProps {
  flight: Flight;
  selectedDate?: string;
  runsOnSelectedDate?: boolean;
}

// Ye FlightDetails component selected flight ki poori itinerary, schedule badge, baggage allowance aur fare summary dikhata hai. Input: Flight object, optional selectedDate aur runsOnSelectedDate flag. Output: flight details cards JSX.
export function FlightDetails({
  flight,
  selectedDate,
  runsOnSelectedDate = true,
}: FlightDetailsProps) {
  const duration =
    flight.duration || calculateDuration(flight.departureTime, flight.arrivalTime);
  const isSoldOut = flight.seatsAvailable <= 0;
  const lowSeats = flight.seatsAvailable > 0 && flight.seatsAvailable <= 10;
  const effectiveDate = selectedDate || flight.displayDate || flight.date || "";
  const isDaily = flight.scheduleType === "daily";

  return (
    <div className="space-y-5">
      <Card padding="lg">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-base font-bold text-sky-700 ring-1 ring-sky-200">
              {flight.airlineCode}
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {flight.airline} · {flight.flightNumber}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <span>Non-stop flight</span>
                {isDaily ? (
                  <Badge variant="sky">
                    Daily · {formatOperatingDays(flight.operatingDays)}
                  </Badge>
                ) : (
                  <Badge variant="warning">Special Flight</Badge>
                )}
              </div>
            </div>
          </div>

          {!runsOnSelectedDate ? (
            <Badge variant="danger">Not operating on selected date</Badge>
          ) : isSoldOut ? (
            <Badge variant="danger">Sold out</Badge>
          ) : (
            <Badge variant={lowSeats ? "warning" : "success"}>
              {flight.seatsAvailable} seats available
            </Badge>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3 sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Departure
            </p>
            <p className="mt-1 text-3xl font-bold text-slate-900">
              {formatTime(flight.departureTime)}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              {flight.from} ({flight.fromCode})
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {effectiveDate
                ? formatDate(effectiveDate)
                : formatOperatingDays(flight.operatingDays)}
            </p>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl bg-slate-50 px-4 py-4 text-center">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Clock className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
              <span>{duration}</span>
            </div>
            <div className="my-2.5 flex w-full items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-300" />
              <span className="h-px flex-1 border-t-2 border-dashed border-slate-300" />
              <Plane className="h-4 w-4 text-sky-600" aria-hidden="true" />
              <span className="h-px flex-1 border-t-2 border-dashed border-slate-300" />
              <span className="h-2 w-2 rounded-full bg-sky-600" />
            </div>
            <span className="text-xs font-medium text-emerald-600">
              Direct Route
            </span>
          </div>

          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Arrival
            </p>
            <p className="mt-1 text-3xl font-bold text-slate-900">
              {formatTime(flight.arrivalTime)}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              {flight.to} ({flight.toCode})
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Base Fare: {formatPrice(flight.price)} / seat
            </p>
          </div>
        </div>
      </Card>

      <Card padding="md">
        <h2 className="text-base font-bold text-slate-900">
          Included in Your Fare
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
            <Briefcase
              className="mt-0.5 h-5 w-5 shrink-0 text-sky-600"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                7 kg Hand Bag
              </p>
              <p className="text-xs text-slate-500">1 carry-on per adult</p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
            <Luggage
              className="mt-0.5 h-5 w-5 shrink-0 text-sky-600"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                15 kg Check-in
              </p>
              <p className="text-xs text-slate-500">Included free of charge</p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Instant Booking
              </p>
              <p className="text-xs text-slate-500">No payment gateway needed</p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-sky-100 bg-sky-50/70 px-4 py-3 text-xs font-medium text-sky-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
          Displayed ticket price includes airport fees and taxes. Confirm your
          seat directly on the right.
        </div>
      </Card>
    </div>
  );
}
