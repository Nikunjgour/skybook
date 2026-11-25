import Link from "next/link";
import { ArrowRight, Plane } from "lucide-react";
import type { Flight } from "@/types";
import {
  calculateDuration,
  formatDate,
  formatPrice,
  formatTime,
} from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface FlightCardProps {
  flight: Flight;
  passengers?: number;
}

// Ye FlightCard component search results me har flight ki timing, duration, seats status aur price dikhata hai. Input: flight aur optional passengers count. Output: interactive flight card JSX.
export function FlightCard({ flight, passengers = 1 }: FlightCardProps) {
  const duration =
    flight.duration || calculateDuration(flight.departureTime, flight.arrivalTime);
  const isSoldOut = flight.seatsAvailable <= 0;
  const lowSeats = flight.seatsAvailable > 0 && flight.seatsAvailable <= 10;
  const detailsHref =
    passengers > 1
      ? `/flights/${flight.id}?passengers=${passengers}`
      : `/flights/${flight.id}`;

  return (
    <Card hoverable padding="md">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5 lg:w-44">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sm font-bold text-sky-700 ring-1 ring-sky-200/70">
            {flight.airlineCode}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {flight.airline}
            </p>
            <p className="text-xs font-medium text-slate-500">
              {flight.flightNumber}
            </p>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-3 items-center gap-3">
          <div>
            <p className="text-lg font-bold text-slate-900 sm:text-xl">
              {formatTime(flight.departureTime)}
            </p>
            <p className="text-xs font-semibold text-slate-700">
              {flight.from} ({flight.fromCode})
            </p>
          </div>

          <div className="flex flex-col items-center text-center">
            <span className="text-xs font-medium text-slate-500">
              {duration}
            </span>
            <div className="my-1.5 flex w-full items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
              <span className="h-px flex-1 border-t border-dashed border-slate-300" />
              <Plane
                className="h-3.5 w-3.5 text-sky-600"
                aria-hidden="true"
              />
              <span className="h-px flex-1 border-t border-dashed border-slate-300" />
              <span className="h-1.5 w-1.5 rounded-full bg-sky-600" />
            </div>
            <span className="text-[11px] font-medium text-emerald-600">
              Non-stop
            </span>
          </div>

          <div className="text-right">
            <p className="text-lg font-bold text-slate-900 sm:text-xl">
              {formatTime(flight.arrivalTime)}
            </p>
            <p className="text-xs font-semibold text-slate-700">
              {flight.to} ({flight.toCode})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 lg:w-56 lg:flex-nowrap lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <div>
            <p className="text-xl font-bold text-slate-900">
              {formatPrice(flight.price)}
            </p>
            <p className="text-xs text-slate-500">{formatDate(flight.date)}</p>
            <div className="mt-1.5">
              {isSoldOut ? (
                <Badge variant="danger">Sold out</Badge>
              ) : (
                <Badge variant={lowSeats ? "warning" : "sky"}>
                  {flight.seatsAvailable} seats left
                </Badge>
              )}
            </div>
          </div>

          <Link
            href={detailsHref}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white shadow-sm shadow-sky-600/20 transition-colors hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
          >
            {isSoldOut ? "Details" : "View"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
