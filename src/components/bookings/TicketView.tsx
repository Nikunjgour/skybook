"use client";

import Link from "next/link";
import { ArrowLeft, Calendar, Plane, Printer, User } from "lucide-react";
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

interface TicketViewProps {
  booking: Booking;
  flight: Flight;
}

// Ye TicketView component boarding-pass design me real booking code, route, date, time, passenger, seats aur totalPrice dikhata hai. Input: booking aur flight objects. Output: e-ticket JSX.
export function TicketView({ booking, flight }: TicketViewProps) {
  const isConfirmed = booking.status === "confirmed";
  const displayCode = booking.bookingCode ?? booking.id;
  const duration =
    flight.duration || calculateDuration(flight.departureTime, flight.arrivalTime);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/bookings"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-sky-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Bookings
        </Link>

        <Button
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          className="print:hidden"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print Ticket
        </Button>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-sky-700 to-blue-700 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
              <Plane className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-sky-100">
                SkyBook E-Ticket / Boarding Pass
              </p>
              <h1 className="text-lg font-bold">
                {flight.airline} · {flight.flightNumber}
              </h1>
            </div>
          </div>

          <div className="text-right">
            <Badge
              variant={isConfirmed ? "success" : "danger"}
              className="bg-white text-xs"
            >
              {isConfirmed ? "Confirmed" : "Cancelled"}
            </Badge>
            <p className="mt-1 font-mono text-xs text-sky-100">
              Booking Code: {displayCode}
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                From
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                {flight.fromCode}
              </p>
              <p className="text-sm font-semibold text-slate-700">
                {flight.from}
              </p>
              <p className="mt-1 text-base font-bold text-sky-700">
                {formatTime(flight.departureTime)}
              </p>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl bg-slate-50 px-4 py-4 text-center">
              <span className="text-xs font-semibold text-slate-600">
                {duration}
              </span>
              <div className="my-2 flex w-full items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-slate-300" />
                <span className="h-px flex-1 border-t-2 border-dashed border-slate-300" />
                <Plane className="h-4 w-4 text-sky-600" aria-hidden="true" />
                <span className="h-px flex-1 border-t-2 border-dashed border-slate-300" />
                <span className="h-2 w-2 rounded-full bg-sky-600" />
              </div>
              <span className="text-xs font-medium text-emerald-600">
                Non-stop
              </span>
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                To
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                {flight.toCode}
              </p>
              <p className="text-sm font-semibold text-slate-700">
                {flight.to}
              </p>
              <p className="mt-1 text-base font-bold text-sky-700">
                {formatTime(flight.arrivalTime)}
              </p>
            </div>
          </div>

          <div className="relative my-7 flex items-center">
            <span className="-ml-9 h-6 w-6 rounded-full border border-slate-200 bg-slate-50 sm:-ml-11" />
            <div className="w-full border-t-2 border-dashed border-slate-200" />
            <span className="-mr-9 h-6 w-6 rounded-full border border-slate-200 bg-slate-50 sm:-mr-11" />
          </div>

          <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            <div>
              <p className="flex items-center gap-1 text-xs font-medium text-slate-400">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                Passenger
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {booking.passengerName}
              </p>
            </div>

            <div>
              <p className="flex items-center gap-1 text-xs font-medium text-slate-400">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Travel Date
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatDate(booking.travelDate || flight.date || "")}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-400">Seats Booked</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {booking.seats} {booking.seats === 1 ? "seat" : "seats"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-400">Total Fare</p>
              <p className="mt-1 text-base font-bold text-sky-700">
                {formatPrice(booking.totalPrice)}
              </p>
            </div>
          </div>

          <div className="mt-7 flex flex-col items-center justify-between gap-4 rounded-2xl bg-slate-50 px-5 py-4 sm:flex-row">
            <div>
              <p className="text-xs font-semibold text-slate-700">
                Check-in &amp; Boarding Info
              </p>
              <p className="text-xs text-slate-500">
                Carry a valid photo ID. Airport check-in closes 45 minutes
                before departure.
              </p>
            </div>
            <div className="text-right font-mono text-xs font-semibold tracking-widest text-slate-500">
              PNR · {displayCode}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
