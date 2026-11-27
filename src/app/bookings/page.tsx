"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Plane,
  RefreshCw,
  Ticket,
} from "lucide-react";
import type { Booking, BookingStatus } from "@/types";
import { useAuth } from "@/context/AuthContext";
import {
  ApiError,
  cancelBookingApi,
  getBookingsApi,
} from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { BookingCard } from "@/components/bookings/BookingCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

type FilterTab = "all" | BookingStatus;

// Ye MyBookingsPage client component /api/bookings se logged-in user ki bookings fetch karta hai, status tabs aur cancel confirmation dialog handle karta hai. Input: koi nahi. Output: bookings dashboard JSX.
export default function MyBookingsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Booking | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Auth ready hone par ya retry trigger par GET /api/bookings se bookings load karte hain
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    getBookingsApi()
      .then((data) => {
        if (!cancelled) {
          setBookings(data.bookings);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Network error while loading bookings."
          );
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
  }, [authLoading, reloadKey]);

  // Ye handler error aane par bookings list dubara load karne ke liye state reset karta hai. Input: koi nahi. Output: void.
  function handleRetry() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  // Ye handler confirmation dialog confirm hone par PATCH /api/bookings/[id] call karke booking cancel karta hai. Input: koi nahi (confirmTarget state use karta hai). Output: Promise<void>.
  async function handleConfirmCancel() {
    if (!confirmTarget) return;

    const targetId = confirmTarget.id;
    setCancellingId(targetId);
    setError(null);
    setStatusMessage(null);

    try {
      const data = await cancelBookingApi(targetId);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === targetId ? { ...item, status: data.booking.status } : item
        )
      );
      setStatusMessage(
        `Booking ${confirmTarget.bookingCode ?? targetId} has been cancelled and the seats have been released.`
      );
      setConfirmTarget(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("An error occurred while cancelling your booking.");
      }
    } finally {
      setCancellingId(null);
    }
  }

  const filteredBookings = bookings.filter((item) =>
    activeTab === "all" ? true : item.status === activeTab
  );

  const counts = {
    all: bookings.length,
    confirmed: bookings.filter((b) => b.status === "confirmed").length,
    cancelled: bookings.filter((b) => b.status === "cancelled").length,
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">
            Traveler Dashboard
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {user
              ? `Flight reservations for ${user.name}`
              : "Loading your account details..."}
          </p>
        </div>

        <Link
          href="/flights"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white shadow-sm shadow-sky-600/20 transition-colors hover:bg-sky-700"
        >
          <Plane className="h-4 w-4" aria-hidden="true" />
          Book New Flight
        </Link>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <Button variant="outline" size="sm" onClick={handleRetry}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Filter bookings by status"
        className="mt-6 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:inline-flex"
      >
        {(["all", "confirmed", "cancelled"] as const).map((tab) => {
          const isSelected = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold capitalize transition-colors sm:text-sm",
                isSelected
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              {tab} ({counts[tab]})
            </button>
          );
        })}
      </div>

      <div className="mt-6 space-y-4">
        {isLoading ? (
          [1, 2].map((item) => (
            <Card key={item} padding="md" className="animate-pulse space-y-4">
              <div className="flex justify-between">
                <div className="h-5 w-40 rounded bg-slate-200" />
                <div className="h-5 w-20 rounded-full bg-slate-200" />
              </div>
              <div className="h-14 w-full rounded-xl bg-slate-100" />
            </Card>
          ))
        ) : filteredBookings.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-7 w-7" aria-hidden="true" />}
            title={`No ${activeTab === "all" ? "" : activeTab} bookings found`}
            description="When you book a flight on SkyBook, your ticket and itinerary details will appear here."
            action={
              <Link
                href="/flights"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
              >
                Explore Flights
              </Link>
            }
          />
        ) : (
          filteredBookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              flight={booking.flight ?? null}
              isCancelling={cancellingId === booking.id}
              onCancel={(target) => setConfirmTarget(target)}
            />
          ))
        )}
      </div>

      {confirmTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <Card padding="lg" className="w-full max-w-md shadow-xl">
            <h2
              id="cancel-dialog-title"
              className="text-lg font-bold text-slate-900"
            >
              Cancel this booking?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Booking{" "}
              <span className="font-mono font-bold text-slate-900">
                {confirmTarget.bookingCode ?? confirmTarget.id}
              </span>{" "}
              ({confirmTarget.seats}{" "}
              {confirmTarget.seats === 1 ? "seat" : "seats"}) will be cancelled
              and the reserved seats will be returned to the flight inventory.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                disabled={cancellingId !== null}
                onClick={() => setConfirmTarget(null)}
              >
                Keep Booking
              </Button>
              <Button
                variant="danger"
                isLoading={cancellingId === confirmTarget.id}
                onClick={handleConfirmCancel}
              >
                Yes, Cancel Booking
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
