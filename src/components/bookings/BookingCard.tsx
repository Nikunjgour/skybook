import Link from "next/link";
import { Calendar, Plane, Ticket, XCircle } from "lucide-react";
import type { Booking, Flight } from "@/types";
import {
  calculateDuration,
  formatDate,
  formatPrice,
  formatTime,
} from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface BookingCardProps {
  booking: Booking;
  flight: Flight | null;
  isCancelling?: boolean;
  onCancel?: (booking: Booking) => void;
}

// Ye BookingCard component user ki ek booking ka bookingCode, route, status badge, totalPrice aur Cancel/View actions dikhata hai. Input: booking, flight, isCancelling, onCancel. Output: booking card JSX.
export function BookingCard({
  booking,
  flight,
  isCancelling = false,
  onCancel,
}: BookingCardProps) {
  const isConfirmed = booking.status === "confirmed";
  const displayCode = booking.bookingCode ?? booking.id;
  const duration = flight
    ? flight.duration ||
      calculateDuration(flight.departureTime, flight.arrivalTime)
    : "--";

  return (
    <Card hoverable padding="md">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-700">
            {displayCode}
          </span>
          <span className="text-sm font-semibold text-slate-900">
            {flight
              ? `${flight.airline} · ${flight.flightNumber}`
              : "Flight schedule unavailable"}
          </span>
        </div>

        <Badge variant={isConfirmed ? "success" : "danger"}>
          {isConfirmed ? "Confirmed" : "Cancelled"}
        </Badge>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12 md:items-center">
        {flight ? (
          <div className="grid grid-cols-3 items-center gap-2 md:col-span-6">
            <div>
              <p className="text-lg font-bold text-slate-900">
                {formatTime(flight.departureTime)}
              </p>
              <p className="text-xs font-semibold text-slate-700">
                {flight.from} ({flight.fromCode})
              </p>
            </div>

            <div className="flex flex-col items-center text-center">
              <span className="text-[11px] font-medium text-slate-500">
                {duration}
              </span>
              <div className="my-1 flex w-full items-center gap-1">
                <span className="h-px flex-1 border-t border-dashed border-slate-300" />
                <Plane
                  className="h-3.5 w-3.5 text-sky-600"
                  aria-hidden="true"
                />
                <span className="h-px flex-1 border-t border-dashed border-slate-300" />
              </div>
              <span className="text-[11px] text-slate-400">Non-stop</span>
            </div>

            <div className="text-right">
              <p className="text-lg font-bold text-slate-900">
                {formatTime(flight.arrivalTime)}
              </p>
              <p className="text-xs font-semibold text-slate-700">
                {flight.to} ({flight.toCode})
              </p>
            </div>
          </div>
        ) : (
          <div className="text-sm text-slate-500 md:col-span-6">
            Flight details currently unavailable.
          </div>
        )}

        <div className="space-y-1 text-xs text-slate-600 md:col-span-3 md:border-l md:border-slate-100 md:pl-4">
          {(booking.travelDate || flight?.date) && (
            <p className="flex items-center gap-1.5 font-medium text-slate-800">
              <Calendar className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
              {formatDate(booking.travelDate || flight?.date || "")}
            </p>
          )}
          <p>
            Passenger:{" "}
            <span className="font-semibold text-slate-900">
              {booking.passengerName}
            </span>
          </p>
          <p>
            Seats:{" "}
            <span className="font-semibold text-slate-900">
              {booking.seats} {booking.seats === 1 ? "seat" : "seats"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 md:col-span-3 md:flex-col md:items-end md:border-t-0 md:pt-0">
          <div className="md:text-right">
            <p className="text-[11px] uppercase tracking-wide text-slate-400">
              Total Fare
            </p>
            <p className="text-lg font-bold text-slate-900">
              {formatPrice(booking.totalPrice)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/bookings/${booking.id}`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-sky-700"
            >
              <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              View Ticket
            </Link>

            {isConfirmed && onCancel && (
              <Button
                variant="outline"
                size="sm"
                isLoading={isCancelling}
                onClick={() => onCancel(booking)}
                className="border-rose-200 text-rose-600 hover:border-rose-300 hover:bg-rose-50"
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
