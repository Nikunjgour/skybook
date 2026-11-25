"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Ticket, UserCheck } from "lucide-react";
import type { Flight } from "@/types";
import { formatDate, formatPrice, formatTime } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

interface BookingFormProps {
  flight: Flight;
  initialSeats?: number;
}

// Ye BookingForm component passenger details leta hai, total price calculate karta hai aur booking confirm karta hai
export function BookingForm({ flight, initialSeats = 1 }: BookingFormProps) {
  const maxSeats = Math.max(1, Math.min(6, flight.seatsAvailable));
  const safeInitialSeats = Math.min(maxSeats, Math.max(1, initialSeats));

  const [passengerName, setPassengerName] = useState("");
  const [seats, setSeats] = useState(safeInitialSeats);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBookingId, setConfirmedBookingId] = useState<string | null>(
    null
  );

  const totalPrice = flight.price * seats;

  // Ye function passenger name validate karke mock booking confirmation state set karta hai
  function handleConfirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = passengerName.trim();

    if (trimmedName.length < 2) {
      setError("Please enter the full passenger name (at least 2 characters).");
      return;
    }

    if (flight.seatsAvailable < seats) {
      setError("Not enough seats available on this flight.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    setTimeout(() => {
      setIsSubmitting(false);
      setConfirmedBookingId("SB-849201");
    }, 450);
  }

  if (confirmedBookingId) {
    return (
      <Card padding="lg" className="border-emerald-200 bg-emerald-50/40">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900">
          Booking Confirmed!
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Your seat on {flight.airline} ({flight.flightNumber}) has been reserved.
        </p>

        <div className="mt-5 space-y-2.5 rounded-xl border border-emerald-200/80 bg-white p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Booking ID</span>
            <span className="font-mono font-bold text-slate-900">
              {confirmedBookingId}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Passenger</span>
            <span className="font-semibold text-slate-900">
              {passengerName.trim()}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Route</span>
            <span className="font-semibold text-slate-900">
              {flight.fromCode} → {flight.toCode}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Departure</span>
            <span className="font-semibold text-slate-900">
              {formatDate(flight.date)} · {formatTime(flight.departureTime)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Seats</span>
            <span className="font-semibold text-slate-900">{seats}</span>
          </div>
          <div className="flex justify-between border-t border-slate-100 pt-2.5">
            <span className="font-semibold text-slate-700">Total Fare</span>
            <span className="text-base font-bold text-sky-700">
              {formatPrice(totalPrice)}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <Link
            href={`/bookings/${confirmedBookingId}`}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            View Ticket
          </Link>
          <Link
            href="/bookings"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Go to My Bookings
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card padding="lg" className="sticky top-24">
      <h2 className="text-lg font-bold text-slate-900">Complete Your Booking</h2>
      <p className="mt-1 text-xs text-slate-500">
        No payment required — review the fare and confirm your seat directly.
      </p>

      <form onSubmit={handleConfirmBooking} className="mt-5 space-y-4">
        <Input
          label="Primary Passenger Name"
          name="passengerName"
          type="text"
          value={passengerName}
          onChange={(e) => {
            setPassengerName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. Aarav Sharma"
          leftIcon={<UserCheck className="h-4 w-4" />}
          error={error ?? undefined}
          required
        />

        <div>
          <label
            htmlFor="booking-seats"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Number of Seats
          </label>
          <select
            id="booking-seats"
            value={seats}
            onChange={(e) => setSeats(Number(e.target.value))}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            {Array.from({ length: maxSeats }, (_, index) => index + 1).map(
              (count) => (
                <option key={count} value={count}>
                  {count} {count === 1 ? "Seat" : "Seats"}
                </option>
              )
            )}
          </select>
        </div>

        <div className="space-y-2.5 rounded-xl bg-slate-50 p-4 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>
              Base Fare ({formatPrice(flight.price)} × {seats})
            </span>
            <span className="font-medium text-slate-900">
              {formatPrice(totalPrice)}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Taxes &amp; Airport Fees</span>
            <span className="font-medium text-emerald-600">Included</span>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
            <span className="font-bold text-slate-900">Total Price</span>
            <span className="text-xl font-bold text-sky-700">
              {formatPrice(totalPrice)}
            </span>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          disabled={flight.seatsAvailable === 0}
        >
          {flight.seatsAvailable === 0 ? "Sold Out" : "Confirm Booking"}
        </Button>

        <p className="text-center text-xs text-slate-400">
          By confirming, you agree to SkyBook&apos;s standard booking terms.
        </p>
      </form>
    </Card>
  );
}
