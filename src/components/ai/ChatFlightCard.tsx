import Link from "next/link";
import { ArrowRight, Calendar, Clock, Plane } from "lucide-react";
import type { Flight } from "@/types";
import {
  formatDate,
  formatOperatingDays,
  formatPrice,
  formatTime,
} from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";

interface ChatFlightCardProps {
  flight: Flight;
}

// Ye ChatFlightCard component AI chat bubble ke andar ek compact flight card aur "View & Book" link dikhata hai. Input: Flight object. Output: flight card JSX.
export function ChatFlightCard({ flight }: ChatFlightCardProps) {
  const effectiveDate = flight.displayDate || flight.date || "";
  const detailsHref = effectiveDate
    ? `/flights/${flight.id}?date=${encodeURIComponent(effectiveDate)}`
    : `/flights/${flight.id}`;

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-slate-900">
            {flight.airline} · {flight.flightNumber}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
            <span>
              {flight.from} ({flight.fromCode})
            </span>
            <Plane className="h-3 w-3 shrink-0 text-sky-600" aria-hidden="true" />
            <span>
              {flight.to} ({flight.toCode})
            </span>
          </p>
        </div>

        <Badge variant={flight.scheduleType === "daily" ? "sky" : "warning"}>
          {flight.scheduleType === "daily"
            ? formatOperatingDays(flight.operatingDays)
            : "Special"}
        </Badge>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
          {formatTime(flight.departureTime)} – {formatTime(flight.arrivalTime)}
        </span>
        {effectiveDate && (
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3 text-slate-400" aria-hidden="true" />
            {formatDate(effectiveDate)}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
        <div>
          <p className="text-sm font-bold text-slate-900">
            {formatPrice(flight.price)}
          </p>
          <p className="text-[11px] font-medium text-emerald-700">
            {flight.seatsAvailable}{" "}
            {flight.seatsAvailable === 1 ? "seat" : "seats"} left
          </p>
        </div>

        <Link
          href={detailsHref}
          className="inline-flex h-8 items-center gap-1 rounded-lg bg-sky-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          View &amp; Book
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
