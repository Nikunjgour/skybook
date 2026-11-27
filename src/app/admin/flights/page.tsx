"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Pencil,
  Plane,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { AdminFlight, PaginationMeta } from "@/types";
import {
  ApiError,
  deleteAdminFlightApi,
  getAdminFlightsApi,
  updateAdminFlightApi,
} from "@/lib/api-client";
import {
  formatDate,
  formatOperatingDays,
  formatPrice,
  formatTime,
} from "@/lib/utils";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { FlightForm } from "@/components/admin/FlightForm";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

// Ye AdminFlightsPage component admin ko Daily/Special flights search, scheduleType filter, add, edit, cancel aur delete karne deta hai. Input: koi nahi. Output: flights management JSX.
export default function AdminFlightsPage() {
  const [flights, setFlights] = useState<AdminFlight[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [scheduleFilter, setScheduleFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingFlight, setEditingFlight] = useState<AdminFlight | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminFlight | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<AdminFlight | null>(null);
  const [isCancellingFlight, setIsCancellingFlight] = useState(false);

  // Filters, scheduleType, search ya page badalne par /api/admin/flights se flights fetch karte hain
  useEffect(() => {
    let cancelled = false;
    getAdminFlightsApi({
      search: appliedSearch || undefined,
      status: statusFilter,
      scheduleType: scheduleFilter,
      page,
      limit: 10,
    })
      .then((data) => {
        if (!cancelled) {
          setFlights(data.flights);
          setPagination(data.pagination);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load flights."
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
  }, [appliedSearch, statusFilter, scheduleFilter, page, reloadKey]);

  // Ye helper flights list reload karne ke liye loading aur reloadKey update karta hai. Input: koi nahi. Output: void.
  function triggerReload() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  // Ye handler flight form save hone par list refresh karke success message dikhata hai. Input: savedFlight aur mode. Output: void.
  function handleFlightSaved(savedFlight: AdminFlight, mode: "create" | "edit") {
    setIsFormOpen(false);
    setEditingFlight(null);
    setActionError(null);
    setActionMessage(
      mode === "create"
        ? `Flight ${savedFlight.flightNumber} has been added.`
        : `Flight ${savedFlight.flightNumber} has been updated.`
    );
    triggerReload();
  }

  // Ye handler ConfirmDialog confirm hone par flight delete karta hai aur 409 error par warning dikhata hai. Input: koi nahi. Output: Promise<void>.
  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setActionError(null);
    setActionMessage(null);

    try {
      const res = await deleteAdminFlightApi(deleteTarget.id);
      setActionMessage(res.message);
      setDeleteTarget(null);
      triggerReload();
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message);
      } else {
        setActionError("An error occurred while deleting the flight.");
      }
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  }

  // Ye handler flight ko cancelled mark karta hai jab us par bookings hon aur delete na ho sake. Input: koi nahi. Output: Promise<void>.
  async function handleConfirmCancelFlight() {
    if (!cancelTarget) return;
    setIsCancellingFlight(true);
    setActionError(null);
    setActionMessage(null);

    try {
      await updateAdminFlightApi(cancelTarget.id, { status: "cancelled" });
      setActionMessage(
        `Flight ${cancelTarget.flightNumber} has been marked as cancelled.`
      );
      setCancelTarget(null);
      triggerReload();
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message);
      } else {
        setActionError("An error occurred while cancelling the flight.");
      }
      setCancelTarget(null);
    } finally {
      setIsCancellingFlight(false);
    }
  }

  const columns: Array<DataTableColumn<AdminFlight>> = [
    {
      key: "flight",
      header: "Flight",
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-xs font-bold text-sky-700">
            {row.airlineCode}
          </span>
          <div>
            <p className="font-semibold text-slate-900">{row.airline}</p>
            <p className="text-xs text-slate-500">{row.flightNumber}</p>
          </div>
        </div>
      ),
    },
    {
      key: "route",
      header: "Route",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.from} ({row.fromCode}) → {row.to} ({row.toCode})
          </p>
          <p className="text-xs text-slate-500">
            {formatTime(row.departureTime)} – {formatTime(row.arrivalTime)} ·{" "}
            {row.duration}
          </p>
        </div>
      ),
    },
    {
      key: "schedule",
      header: "Schedule",
      render: (row) =>
        row.scheduleType === "daily" ? (
          <Badge variant="sky">
            Daily ({formatOperatingDays(row.operatingDays)})
          </Badge>
        ) : (
          <Badge variant="neutral">
            Special ({row.date ? formatDate(row.date) : "N/A"})
          </Badge>
        ),
    },
    {
      key: "price",
      header: "Price",
      render: (row) => (
        <span className="font-bold text-slate-900">
          {formatPrice(row.price)}
        </span>
      ),
    },
    {
      key: "seats",
      header: "Seats",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-900">
            {row.seatsAvailable} / {row.seatsTotal} avail
          </p>
          <p className="text-slate-500">
            {row.bookedSeats} booked{" "}
            {row.displayDate ? `(${row.displayDate})` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.status === "scheduled" ? "success" : "danger"}>
          {row.status === "scheduled" ? "Scheduled" : "Cancelled"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={`/admin/flights/${row.id}`}
            title="View Date-wise Seats & Bookings"
            aria-label={`View date-wise seats and bookings for ${row.flightNumber}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            title="Edit Flight"
            aria-label={`Edit flight ${row.flightNumber}`}
            onClick={() => {
              setEditingFlight(row);
              setIsFormOpen(true);
            }}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          {row.status === "scheduled" && (
            <button
              type="button"
              title="Mark Flight Cancelled"
              onClick={() => setCancelTarget(row)}
              className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-amber-200 bg-amber-50 px-2 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-100"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            title="Delete Flight"
            aria-label={`Delete flight ${row.flightNumber}`}
            onClick={() => setDeleteTarget(row)}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 transition-colors hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">
            Schedule Management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Flights</h1>
        </div>

        <Button
          onClick={() => {
            setEditingFlight(null);
            setIsFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Flight
        </Button>
      </div>

      {actionMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionMessage}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      <Card padding="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setIsLoading(true);
            setAppliedSearch(searchInput.trim());
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search airline, flight no, city..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <select
            aria-label="Filter flights by schedule type"
            value={scheduleFilter}
            onChange={(e) => {
              setPage(1);
              setIsLoading(true);
              setScheduleFilter(e.target.value);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="all">All Schedules</option>
            <option value="daily">Daily Flights</option>
            <option value="special">Special Flights</option>
          </select>

          <select
            aria-label="Filter flights by status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setIsLoading(true);
              setStatusFilter(e.target.value);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <Button type="submit" size="sm" className="h-10">
            Search
          </Button>
        </form>
      </Card>

      <DataTable
        columns={columns}
        data={flights}
        keyExtractor={(row) => row.id}
        isLoading={isLoading}
        error={error}
        onRetry={triggerReload}
        emptyIcon={<Plane className="h-7 w-7" aria-hidden="true" />}
        emptyTitle="No flights found"
        emptyDescription="Add a new flight or clear your search filters."
        pagination={pagination}
        onPageChange={(nextPage) => {
          setIsLoading(true);
          setPage(nextPage);
        }}
      />

      {isFormOpen && (
        <FlightForm
          initialFlight={editingFlight}
          onClose={() => {
            setIsFormOpen(false);
            setEditingFlight(null);
          }}
          onSaved={handleFlightSaved}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this flight?"
        description={
          deleteTarget
            ? `Flight ${deleteTarget.flightNumber} (${deleteTarget.from} → ${deleteTarget.to}) will be permanently deleted. If it has confirmed bookings, please cancel them first.`
            : ""
        }
        confirmLabel="Yes, Delete Flight"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Mark flight as cancelled?"
        description={
          cancelTarget
            ? `Marking flight ${cancelTarget.flightNumber} as cancelled will hide it from customer search results and prevent new bookings.`
            : ""
        }
        confirmLabel="Mark Cancelled"
        variant="danger"
        isLoading={isCancellingFlight}
        onConfirm={handleConfirmCancelFlight}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
