"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Lock, UserCheck } from "lucide-react";
import type { Flight } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { ApiError, createBookingApi } from "@/lib/api-client";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

interface BookingFormProps {
  flight: Flight;
  initialSeats?: number;
}

// Ye BookingForm component passenger name, seats count aur live total price dikhata hai aur login check ke baad POST /api/bookings se booking confirm karta hai. Input: flight aur initialSeats. Output: booking form Card JSX.
export function BookingForm({ flight, initialSeats = 1 }: BookingFormProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading: authLoading } = useAuth();

  const isSoldOut = flight.seatsAvailable <= 0;
  const maxSeats = isSoldOut ? 1 : Math.min(9, flight.seatsAvailable);
  const safeInitialSeats = Math.min(maxSeats, Math.max(1, initialSeats));

  const [passengerName, setPassengerName] = useState("");
  const [hasEditedName, setHasEditedName] = useState(false);
  const [seats, setSeats] = useState(safeInitialSeats);
  const [error, setError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Agar user logged in hai aur passenger name abhi edit nahi hua to user ka naam pre-fill karte hain
  useEffect(() => {
    if (user && !hasEditedName && !passengerName) {
      setPassengerName(user.name);
    }
  }, [user, hasEditedName, passengerName]);

  const totalPrice = flight.price * seats;

  // Ye handler Confirm Booking click par login check karta hai, input validate karta hai aur POST /api/bookings call karta hai. Input: FormEvent. Output: Promise<void>.
  async function handleConfirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setApiError(null);

    if (isSoldOut) {
      setApiError("Ye flight sold out ho chuki hai.");
      return;
    }

    if (!authLoading && !user) {
      const returnPath =
        seats > 1 ? `${pathname}?passengers=${seats}` : pathname;
      router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
      return;
    }

    const trimmedName = passengerName.trim();
    if (trimmedName.length < 2) {
      setError("Passenger ka poora naam (kam se kam 2 characters) likhein.");
      return;
    }

    if (seats > flight.seatsAvailable) {
      setError(`Sirf ${flight.seatsAvailable} seats hi available hain.`);
      return;
    }

    setIsSubmitting(true);

    try {
      const data = await createBookingApi({
        flightId: flight.id,
        passengerName: trimmedName,
        seats,
      });

      setSuccessMessage("Booking confirm ho gayi! E-ticket par ja rahe hain...");
      router.push(`/bookings/${data.booking.id}?confirmed=1`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(err.message);
      } else {
        setApiError("Booking confirm karte waqt network error aaya.");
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
            setHasEditedName(true);
            setPassengerName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. Aarav Sharma"
          leftIcon={<UserCheck className="h-4 w-4" />}
          error={error ?? undefined}
          disabled={isSoldOut || isSubmitting}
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
            disabled={isSoldOut || isSubmitting}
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

        {!authLoading && !user && !isSoldOut && (
          <p className="flex items-center gap-1.5 rounded-xl bg-sky-50 px-3.5 py-2 text-xs font-medium text-sky-800">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Booking confirm karne par aapko pehle login page par bheja jayega.
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          disabled={isSoldOut}
        >
          {isSoldOut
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
