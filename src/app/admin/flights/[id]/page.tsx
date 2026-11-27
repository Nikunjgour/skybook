"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  RefreshCw,
  Ticket,
  XCircle,
} from "lucide-react";
import type { AdminFlight, Booking } from "@/types";
import {
  ApiError,
  cancelAdminBookingApi,
  getAdminFlightDetailApi,
} from "@/lib/api-client";
import {
  formatDate,
  formatOperatingDays,
  formatPrice,
  formatTime,
} from "@/lib/utils";
import { SeatMap } from "@/components/admin/SeatMap";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface AdminFlightDetailPageProps {
  params: Promise<{ id: string }>;
}

// Ye AdminFlightDetailPage component date picker ke saath kisi bhi date ki flight seats (total, booked, available) aur us date ki bookings dikhata hai. Input: params Promise<{ id }>. Output: flight seats & bookings JSX.
export default function AdminFlightDetailPage({
  params,
}: AdminFlightDetailPageProps) {
  const { id } = use(params);

  const [flight, setFlight] = useState<AdminFlight | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [runsOnSelectedDate, setRunsOnSelectedDate] = useState(true);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Flight ID, selectedDate ya reloadKey badalne par /api/admin/flights/[id] se date-wise seats aur bookings fetch karte hain
  useEffect(() => {
    let cancelled = false;
    getAdminFlightDetailApi(id, selectedDate || undefined)
      .then((data) => {
        if (!cancelled) {
          setFlight(data.flight);
          setBookings(data.bookings);
          setRunsOnSelectedDate(data.runsOnSelectedDate);
          if (!selectedDate) {
            setSelectedDate(data.selectedDate);
          }
          setError(null);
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
            setError("Failed to load flight seats and bookings.");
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
  }, [id, selectedDate, reloadKey]);

  // Ye handler data dubara load karne ke liye reloadKey increment karta hai. Input: koi nahi. Output: void.
  function triggerReload() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  // Ye handler confirmation ke baad booking cancel karke us date ki seats aur bookings list refresh karta hai. Input: koi nahi. Output: Promise<void>.
  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setIsCancelling(true);
    setStatusMessage(null);
    setError(null);

    try {
      await cancelAdminBookingApi(cancelTarget.id);
      setStatusMessage(
        `Booking ${cancelTarget.bookingCode ?? cancelTarget.id} has been cancelled and seats for that date have been restored.`
      );
      setCancelTarget(null);
      triggerReload();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("An error occurred while cancelling the booking.");
      }
      setCancelTarget(null);
    } finally {
      setIsCancelling(false);
    }
  }

  if (isNotFound) {
    notFound();
  }

  const bookingColumns: Array<DataTableColumn<Booking>> = [
    {
      key: "code",
      header: "Booking Code",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-900">
          {row.bookingCode ?? row.id}
        </span>
      ),
    },
    {
      key: "passenger",
      header: "Passenger / Account",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.passengerName}</p>
          <p className="text-xs text-slate-500">
            {row.user ? `${row.user.name} (${row.user.email})` : "User"}
          </p>
        </div>
      ),
    },
    {
      key: "travelDate",
      header: "Travel Date",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {formatDate(row.travelDate)}
        </span>
      ),
    },
    {
      key: "seats",
      header: "Seats",
      render: (row) => (
        <span className="font-semibold text-slate-900">{row.seats}</span>
      ),
    },
    {
      key: "totalPrice",
      header: "Total Fare",
      render: (row) => (
        <span className="font-bold text-slate-900">
          {formatPrice(row.totalPrice)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.status === "confirmed" ? "success" : "danger"}>
          {row.status === "confirmed" ? "Confirmed" : "Cancelled"}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action",
      className: "text-right",
      render: (row) =>
        row.status === "confirmed" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCancelTarget(row)}
            className="border-rose-200 text-rose-600 hover:bg-rose-50"
          >
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Cancel
          </Button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/flights"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-sky-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Flights
        </Link>

        <div className="flex items-center gap-2">
          <label
            htmlFor="admin-flight-date-picker"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            <Calendar className="h-4 w-4 text-sky-600" aria-hidden="true" />
            Check Date:
          </label>
          <input
            id="admin-flight-date-picker"
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) {
                setIsLoading(true);
                setSelectedDate(e.target.value);
              }
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {isLoading ? (
        <Card padding="lg" className="h-64 animate-pulse bg-white">
          <div className="h-8 w-64 rounded bg-slate-200" />
          <div className="mt-6 h-36 w-full rounded-2xl bg-slate-100" />
        </Card>
      ) : error || !flight ? (
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Unable to load flight details
          </h1>
          <p className="mt-1 text-sm text-slate-500">{error}</p>
          <div className="mt-4">
            <Button variant="primary" size="sm" onClick={triggerReload}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <Card padding="lg">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">
                  {flight.airline} · {flight.flightNumber}
                </p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900">
                  {flight.from} ({flight.fromCode}) → {flight.to} ({flight.toCode})
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  {flight.scheduleType === "daily"
                    ? `Daily (${formatOperatingDays(flight.operatingDays)})`
                    : `Special (${flight.date ? formatDate(flight.date) : "N/A"})`}{" "}
                  · {formatTime(flight.departureTime)} –{" "}
                  {formatTime(flight.arrivalTime)} · {formatPrice(flight.price)} / seat
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={runsOnSelectedDate ? "sky" : "warning"}>
                  {runsOnSelectedDate
                    ? `Operates on ${formatDate(selectedDate)}`
                    : `Does not operate on ${formatDate(selectedDate)}`}
                </Badge>
                <Badge
                  variant={flight.status === "scheduled" ? "success" : "danger"}
                >
                  {flight.status === "scheduled" ? "Scheduled" : "Cancelled"}
                </Badge>
              </div>
            </div>
          </Card>

          <SeatMap
            seatsTotal={flight.seatsTotal}
            bookedSeats={flight.bookedSeats}
            seatsAvailable={flight.seatsAvailable}
          />

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">
              Bookings on {formatDate(selectedDate)} ({bookings.length})
            </h2>
            <DataTable
              columns={bookingColumns}
              data={bookings}
              keyExtractor={(row) => row.id}
              emptyIcon={<Ticket className="h-7 w-7" aria-hidden="true" />}
              emptyTitle="No bookings on this date"
              emptyDescription="Select another date using the date picker above to view seat availability and bookings."
            />
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this booking?"
        description={
          cancelTarget
            ? `Booking ${cancelTarget.bookingCode ?? cancelTarget.id} (${cancelTarget.seats} seats on ${formatDate(cancelTarget.travelDate)}) will be cancelled and its seats will be restored for this date.`
            : ""
        }
        confirmLabel="Yes, Cancel Booking"
        variant="danger"
        isLoading={isCancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
