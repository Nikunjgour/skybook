"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { notFound, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import type { Booking } from "@/types";
import { ApiError, getBookingByIdApi } from "@/lib/api-client";
import { TicketView } from "@/components/bookings/TicketView";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

interface BookingDetailPageProps {
  params: Promise<{ id: string }>;
}

// Ye inner component GET /api/bookings/[id] se booking detail fetch karke e-ticket aur confirmation banner dikhata hai. Input: booking id string. Output: ticket detail JSX.
function BookingDetailContent({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const justConfirmed = searchParams.get("confirmed") === "1";

  const [booking, setBooking] = useState<Booking | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Booking ID ya retry trigger badalne par /api/bookings/[id] se ticket detail load karte hain
  useEffect(() => {
    let cancelled = false;
    getBookingByIdApi(id)
      .then((data) => {
        if (!cancelled) {
          setBooking(data.booking);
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
            setError("Ticket detail load karne me network error aaya.");
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  // Ye handler error aane par ticket detail dubara fetch karne ke liye state reset karta hai. Input: koi nahi. Output: void.
  function handleRetry() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  if (isNotFound) {
    notFound();
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card padding="lg" className="animate-pulse space-y-5">
          <div className="h-16 w-full rounded-xl bg-slate-200" />
          <div className="h-28 w-full rounded-xl bg-slate-100" />
          <div className="h-20 w-full rounded-xl bg-slate-100" />
        </Card>
      </div>
    );
  }

  if (error || !booking || !booking.flight) {
    return (
      <div className="mx-auto max-w-xl">
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Ticket open nahi ho saka
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {error ?? "Booking ya flight detail available nahi hai."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button variant="primary" size="sm" onClick={handleRetry}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
            <Link
              href="/bookings"
              className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              My Bookings
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {justConfirmed && (
        <div
          role="status"
          className="mx-auto flex max-w-3xl items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-semibold text-emerald-800"
        >
          <CheckCircle2
            className="h-5 w-5 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <span>
            Booking confirmed! Aapka e-ticket aur booking code (
            {booking.bookingCode ?? booking.id}) ready hai.
          </span>
        </div>
      )}

      <TicketView booking={booking} flight={booking.flight} />
    </div>
  );
}

// Ye BookingDetailPage route param unwrap karke BookingDetailContent ko Suspense me render karta hai. Input: params Promise<{ id }>. Output: ticket page JSX.
export default function BookingDetailPage({ params }: BookingDetailPageProps) {
  const { id } = use(params);

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <div className="flex justify-center py-16">
            <Spinner size="lg" label="Loading e-ticket" />
          </div>
        }
      >
        <BookingDetailContent id={id} />
      </Suspense>
    </div>
  );
}
