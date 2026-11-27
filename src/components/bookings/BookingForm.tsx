"use client";

import { useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Lock, UserCheck } from "lucide-react";
import type { Flight } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { ApiError, createBookingApi } from "@/lib/api-client";
import { formatDate, formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

interface BookingFormProps {
  flight: Flight;
  travelDate: string;
  runsOnSelectedDate?: boolean;
  isCheckingDate?: boolean;
  initialSeats?: number;
}

// Ye BookingForm component passenger name, selected travelDate, seats count aur live total price dikhata hai aur login check ke baad POST /api/bookings se booking confirm karta hai. Input: flight, travelDate, runsOnSelectedDate, isCheckingDate, initialSeats. Output: booking form Card JSX.
export function BookingForm({
  flight,
  travelDate,
  runsOnSelectedDate = true,
  isCheckingDate = false,
  initialSeats = 1,
}: BookingFormProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading: authLoading } = useAuth();

  const canOperateOnDate = runsOnSelectedDate && Boolean(travelDate);
  const isSoldOut = flight.seatsAvailable <= 0;
  const maxSeats = isSoldOut || !canOperateOnDate ? 1 : Math.min(9, flight.seatsAvailable);
  const safeInitialSeats = Math.min(maxSeats, Math.max(1, initialSeats));

  // Null hone par logged-in user ka naam fallback ke taur par dikhate hain bina extra effect ke
  const [customPassengerName, setCustomPassengerName] = useState<string | null>(
    null
  );
  const [seats, setSeats] = useState(safeInitialSeats);
  const [error, setError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveSeats = Math.min(seats, maxSeats);
  const passengerName = customPassengerName ?? user?.name ?? "";
  const totalPrice = flight.price * effectiveSeats;

  // Ye handler Confirm Booking click par login aur selected travelDate check karta hai, input validate karta hai aur POST /api/bookings call karta hai. Input: FormEvent. Output: Promise<void>.
  async function handleConfirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setApiError(null);

    if (!canOperateOnDate) {
      setApiError("This flight does not operate on the selected travel date.");
      return;
    }

    if (isSoldOut) {
      setApiError("All seats for this travel date are sold out.");
      return;
    }

    if (!authLoading && !user) {
      const redirectParams = new URLSearchParams();
      if (travelDate) redirectParams.set("date", travelDate);
      if (effectiveSeats > 1) redirectParams.set("passengers", String(effectiveSeats));
      const query = redirectParams.toString();
      const returnPath = query ? `${pathname}?${query}` : pathname;
      router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      return;
    }

    const trimmedName = passengerName.trim();
    if (trimmedName.length < 2) {
      setError("Please enter the passenger's full name (at least 2 characters).");
      return;
    }

    if (effectiveSeats > flight.seatsAvailable) {
      setError(`Only ${flight.seatsAvailable} ${flight.seatsAvailable === 1 ? "seat is" : "seats are"} available.`);
      return;
    }

    setIsSubmitting(true);

    try {
      const data = await createBookingApi({
        flightId: flight.id,
        passengerName: trimmedName,
        travelDate,
        seats: effectiveSeats,
      });

      setSuccessMessage("Booking confirmed! Redirecting to your e-ticket...");
      router.push(`/bookings/${data.booking.id}?confirmed=1`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(err.message);
      } else {
        setApiError("Network error while confirming booking. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding="lg" className="sticky top-24">
      <h2 className="text-lg font-bold text-slate-900">Complete Your Booking</h2>
      <p className="mt-1 text-xs text-slate-500">
        No payment required — review the fare and confirm your seat directly.
      </p>

      {successMessage && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {apiError && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{apiError}</span>
        </div>
      )}

      <form onSubmit={handleConfirmBooking} className="mt-5 space-y-4">
        <Input
          label="Primary Passenger Name"
          name="passengerName"
          type="text"
          value={passengerName}
          onChange={(e) => {
            setCustomPassengerName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. Aarav Sharma"
          leftIcon={<UserCheck className="h-4 w-4" />}
          error={error ?? undefined}
          disabled={!canOperateOnDate || isSoldOut || isCheckingDate || isSubmitting}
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
            value={effectiveSeats}
            disabled={!canOperateOnDate || isSoldOut || isCheckingDate || isSubmitting}
            onChange={(e) => setSeats(Number(e.target.value))}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:bg-slate-50"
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
            <span>Travel Date</span>
            <span className="font-semibold text-slate-900">
              {travelDate ? formatDate(travelDate) : "Select date"}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>
              Base Fare ({formatPrice(flight.price)} × {effectiveSeats})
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

        {!runsOnSelectedDate && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
            This flight does not operate on the selected date. Please pick an operating date above.
          </p>
        )}

        {!authLoading && !user && canOperateOnDate && !isSoldOut && (
          <p className="flex items-center gap-1.5 rounded-xl bg-sky-50 px-3.5 py-2 text-xs font-medium text-sky-800">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            You will be redirected to sign in before confirming your booking.
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          fullWidth
          isLoading={isSubmitting || isCheckingDate}
          disabled={!canOperateOnDate || isSoldOut}
        >
          {!runsOnSelectedDate
            ? "Not Operating on This Date"
            : isSoldOut
              ? "Sold Out"
              : !authLoading && !user
                ? "Login & Confirm Booking"
                : "Confirm Booking"}
        </Button>

        <p className="text-center text-xs text-slate-400">
          By confirming, you agree to SkyBook&apos;s standard booking terms.
        </p>
      </form>
    </Card>
  );
}
