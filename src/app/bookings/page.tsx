"use client";

import { useState } from "react";
import Link from "next/link";
import { Plane, Ticket } from "lucide-react";
import type { Booking, BookingStatus } from "@/types";
import { MOCK_BOOKINGS, MOCK_USER, getFlightById } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { BookingCard } from "@/components/bookings/BookingCard";
import { EmptyState } from "@/components/ui/EmptyState";

type FilterTab = "all" | BookingStatus;

// Ye MyBookingsPage user ki bookings list, status filter tabs aur UI-only cancel action dikhata hai
export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>(MOCK_BOOKINGS);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Ye function UI me kisi booking ka status confirmed se cancelled me update karta hai
  function handleCancelBooking(bookingId: string) {
    setCancellingId(bookingId);
    setTimeout(() => {
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId ? { ...item, status: "cancelled" } : item
        )
      );
      setCancellingId(null);
    }, 350);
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
            Showing flight reservations for{" "}
            <span className="font-semibold text-slate-700">
              {MOCK_USER.name}
            </span>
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

      <div
        role="tablist"
        aria-label="Filter bookings by status"
        className="mt-6 inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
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
                "rounded-lg px-4 py-2 text-xs font-semibold capitalize transition-colors sm:text-sm cursor-pointer",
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
        {filteredBookings.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-7 w-7" aria-hidden="true" />}
            title={`No ${activeTab === "all" ? "" : activeTab} bookings found`}
            description="Once you book a flight on SkyBook, your ticket and itinerary details will appear here."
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
          filteredBookings.map((booking) => {
            const flight = getFlightById(booking.flightId);
            if (!flight) return null;

            return (
              <BookingCard
                key={booking.id}
                booking={booking}
                flight={flight}
                isCancelling={cancellingId === booking.id}
                onCancel={handleCancelBooking}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
