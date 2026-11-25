"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  IndianRupee,
  Plane,
  RefreshCw,
  Ticket,
  Users,
} from "lucide-react";
import type { AdminStats, Booking } from "@/types";
import { ApiError, getAdminStatsApi } from "@/lib/api-client";
import { formatDate, formatPrice } from "@/lib/utils";
import { StatCard } from "@/components/admin/StatCard";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

// Ye AdminDashboardPage component /api/admin/stats se dashboard metrics aur recent 5 bookings dikhata hai. Input: koi nahi. Output: admin dashboard JSX.
export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Dashboard mount ya retry par backend se fresh admin stats fetch karte hain
  useEffect(() => {
    let cancelled = false;
    getAdminStatsApi()
      .then((data) => {
        if (!cancelled) {
          setStats(data.stats);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Dashboard stats load karne me network error aaya."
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
  }, [reloadKey]);

  // Ye handler error aane par stats reload karne ke liye state reset karta hai. Input: koi nahi. Output: void.
  function handleRetry() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  const recentColumns: Array<DataTableColumn<Booking>> = [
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
      header: "Passenger / User",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.passengerName}</p>
          <p className="text-xs text-slate-500">
            {row.user?.email ?? "Registered User"}
          </p>
        </div>
      ),
    },
    {
      key: "flight",
      header: "Flight",
      render: (row) =>
        row.flight ? (
          <div>
            <p className="font-semibold text-slate-800">
              {row.flight.fromCode} → {row.flight.toCode}
            </p>
            <p className="text-xs text-slate-500">
              {row.flight.flightNumber} · {formatDate(row.travelDate || row.flight.date || "")}
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">N/A</span>
        ),
    },
    {
      key: "amount",
      header: "Total",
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
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">
            Admin Overview
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            SkyBook Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/flights"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
          >
            Manage Flights
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {error ? (
        <Card padding="lg" className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Stats load nahi ho sake
          </h2>
          <p className="mt-1 text-sm text-slate-500">{error}</p>
          <div className="mt-4">
            <Button variant="primary" size="sm" onClick={handleRetry}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        </Card>
      ) : isLoading || !stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5].map((item) => (
            <Card key={item} padding="md" className="h-28 animate-pulse bg-white" >
              <div className="h-4 w-24 rounded bg-slate-200" />
              <div className="mt-4 h-7 w-20 rounded bg-slate-200" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title="Total Users"
            value={stats.totalUsers}
            subtitle="Registered accounts"
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
            accent="sky"
          />
          <StatCard
            title="Total Flights"
            value={stats.totalFlights}
            subtitle="Active & archived routes"
            icon={<Plane className="h-5 w-5" aria-hidden="true" />}
            accent="violet"
          />
          <StatCard
            title="Total Bookings"
            value={stats.totalBookings}
            subtitle={`${stats.confirmedBookings} confirmed · ${stats.cancelledBookings} cancelled`}
            icon={<Ticket className="h-5 w-5" aria-hidden="true" />}
            accent="emerald"
          />
          <StatCard
            title="Total Booking Value"
            value={formatPrice(stats.totalBookingValue)}
            subtitle="Confirmed bookings total"
            icon={<IndianRupee className="h-5 w-5" aria-hidden="true" />}
            accent="amber"
          />
          <StatCard
            title="Today's Bookings"
            value={stats.todayBookings}
            subtitle="Booked today (UTC)"
            icon={<CalendarCheck className="h-5 w-5" aria-hidden="true" />}
            accent="slate"
          />
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Recent Bookings</h2>
          <Link
            href="/admin/bookings"
            className="text-sm font-semibold text-sky-600 hover:text-sky-700"
          >
            View all bookings
          </Link>
        </div>
        <DataTable
          columns={recentColumns}
          data={stats?.recentBookings ?? []}
          keyExtractor={(row) => row.id}
          isLoading={isLoading}
          emptyIcon={<Ticket className="h-7 w-7" aria-hidden="true" />}
          emptyTitle="Abhi tak koi booking nahi hui"
          emptyDescription="Jaise hi users ya admin bookings create karenge, recent activity yahan dikhegi."
        />
      </div>
    </div>
  );
}
