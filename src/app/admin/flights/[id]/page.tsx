"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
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
import { formatDate, formatPrice, formatTime } from "@/lib/utils";
import { SeatMap } from "@/components/admin/SeatMap";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface AdminFlightDetailPageProps {
  params: Promise<{ id: string }>;
}

// Ye AdminFlightDetailPage component ek flight ki seat occupancy map aur us flight ki saari bookings dikhata hai aur cancel action support karta hai. Input: params Promise<{ id }>. Output: flight seats & bookings JSX.
export default function AdminFlightDetailPage({
  params,
}: AdminFlightDetailPageProps) {
  const { id } = use(params);

  const [flight, setFlight] = useState<AdminFlight | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Flight ID ya reloadKey badalne par /api/admin/flights/[id] se seats + bookings fetch karte hain
  useEffect(() => {
    let cancelled = false;
    getAdminFlightDetailApi(id)
      .then((data) => {
        if (!cancelled) {
          setFlight(data.flight);
          setBookings(data.bookings);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
            setIsNotFound(true);
          } else if (err instanceof ApiError) {
            setError(err.message);
          } else {
            setError("Flight seats aur bookings load karne me error aaya.");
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

  // Ye handler data dubara load karne ke liye reloadKey increment karta hai. Input: koi nahi. Output: void.
  function triggerReload() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  // Ye handler confirmation ke baad booking cancel karke flight seats aur bookings list refresh karta hai. Input: koi nahi. Output: Promise<void>.
  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setIsCancelling(true);
    setStatusMessage(null);
    setError(null);

    try {
      await cancelAdminBookingApi(cancelTarget.id);
      setStatusMessage(
        `Booking ${cancelTarget.bookingCode ?? cancelTarget.id} cancel ho gayi aur seats restore ho gayin.`
      );
      setCancelTarget(null);
      triggerReload();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Booking cancel karne me error aaya.");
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
            Flight detail load nahi ho saki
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
                  {formatDate(flight.date)} · {formatTime(flight.departureTime)} –{" "}
                  {formatTime(flight.arrivalTime)} · {formatPrice(flight.price)} / seat
                </p>
              </div>
              <Badge
                variant={flight.status === "scheduled" ? "success" : "danger"}
              >
                {flight.status === "scheduled" ? "Scheduled" : "Cancelled"}
              </Badge>
            </div>
          </Card>

          <SeatMap
            seatsTotal={flight.seatsTotal}
            bookedSeats={flight.bookedSeats}
            seatsAvailable={flight.seatsAvailable}
          />

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">
              Flight Bookings ({bookings.length})
            </h2>
            <DataTable
              columns={bookingColumns}
              data={bookings}
              keyExtractor={(row) => row.id}
              emptyIcon={<Ticket className="h-7 w-7" aria-hidden="true" />}
              emptyTitle="Is flight par abhi koi booking nahi hai"
              emptyDescription="Jab passengers is flight par ticket book karenge to unki list yahan dikhegi."
            />
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this booking?"
        description={
          cancelTarget
            ? `Booking ${cancelTarget.bookingCode ?? cancelTarget.id} (${cancelTarget.seats} seats) cancel ho jayegi aur seats flight me wapas add ho jayengi.`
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
