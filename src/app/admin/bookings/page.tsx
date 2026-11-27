"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Search,
  Ticket,
  X,
  XCircle,
} from "lucide-react";
import type {
  AdminFlight,
  AdminUser,
  Booking,
  PaginationMeta,
} from "@/types";
import {
  ApiError,
  cancelAdminBookingApi,
  createAdminBookingApi,
  getAdminBookingsApi,
  getAdminFlightsApi,
  getAdminUsersApi,
  getFlightByIdApi,
} from "@/lib/api-client";
import {
  formatDate,
  formatOperatingDays,
  formatPrice,
  getClientOperatingDates,
  getTodayDateString,
} from "@/lib/utils";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

const EMPTY_SUBSCRIBE = () => () => {};

// Ye AdminBookingsPage component admin ko saari bookings filter/search karne, specific travelDate ke saath kisi user ke liye booking create karne aur cancel karne deta hai. Input: koi nahi. Output: bookings management JSX.
export default function AdminBookingsPage() {
  const todayDate = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    getTodayDateString,
    () => ""
  );

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  // Admin Create Booking Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [usersOptions, setUsersOptions] = useState<AdminUser[]>([]);
  const [flightsOptions, setFlightsOptions] = useState<AdminFlight[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedFlightId, setSelectedFlightId] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [availableSeatsForDate, setAvailableSeatsForDate] = useState<
    number | null
  >(null);
  const [runsOnDate, setRunsOnDate] = useState<boolean>(true);
  const [passengerName, setPassengerName] = useState("");
  const [seats, setSeats] = useState(1);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Bookings list search, status ya page badalne par load karte hain
  useEffect(() => {
    let cancelled = false;
    getAdminBookingsApi({
      search: appliedSearch || undefined,
      status: statusFilter,
      page,
      limit: 10,
    })
      .then((data) => {
        if (!cancelled) {
          setBookings(data.bookings);
          setPagination(data.pagination);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load bookings."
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
  }, [appliedSearch, statusFilter, page, reloadKey]);

  // Modal khulne ya user search change hone par active users aur scheduled flights load karte hain
  useEffect(() => {
    if (!isCreateOpen) return;
    let cancelled = false;

    Promise.all([
      getAdminUsersApi({
        search: userSearch.trim() || undefined,
        status: "active",
        limit: 25,
      }),
      getAdminFlightsApi({ status: "scheduled", limit: 50 }),
    ])
      .then(([usersRes, flightsRes]) => {
        if (!cancelled) {
          setUsersOptions(usersRes.users);
          setFlightsOptions(flightsRes.flights);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setModalError(
            err instanceof ApiError
              ? err.message
              : "Unable to load users or flights list."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isCreateOpen, userSearch]);

  // Flight aur travelDate select hone par live us date ki seat availability check karte hain
  useEffect(() => {
    if (!isCreateOpen || !selectedFlightId || !travelDate) {
      return;
    }
    let cancelled = false;
    getFlightByIdApi(selectedFlightId, travelDate)
      .then((res) => {
        if (!cancelled) {
          setAvailableSeatsForDate(res.flight.seatsAvailable);
          setRunsOnDate(res.runsOnSelectedDate);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAvailableSeatsForDate(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isCreateOpen, selectedFlightId, travelDate]);

  // Ye helper bookings list refresh karne ke liye state update karta hai. Input: koi nahi. Output: void.
  function triggerReload() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  // Ye handler flight change par default valid travelDate set karta hai. Input: flightId string. Output: void.
  function handleFlightSelectChange(flightId: string) {
    setSelectedFlightId(flightId);
    setAvailableSeatsForDate(null);
    setRunsOnDate(true);
    const flight = flightsOptions.find((f) => f.id === flightId);
    if (!flight) {
      setTravelDate("");
      return;
    }
    if (flight.scheduleType === "special") {
      setTravelDate(flight.date ?? "");
    } else {
      const nextDates = getClientOperatingDates(flight.operatingDays, 1, 60);
      setTravelDate(nextDates[0] ?? todayDate);
    }
  }

  // Ye handler confirmation dialog par booking cancel karta hai. Input: koi nahi. Output: Promise<void>.
  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setIsCancelling(true);
    setActionError(null);
    setActionMessage(null);

    try {
      await cancelAdminBookingApi(cancelTarget.id);
      setActionMessage(
        `Booking ${cancelTarget.bookingCode ?? cancelTarget.id} has been cancelled and seats for that date have been restored.`
      );
      setCancelTarget(null);
      triggerReload();
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message);
      } else {
        setActionError("An error occurred while cancelling the booking.");
      }
      setCancelTarget(null);
    } finally {
      setIsCancelling(false);
    }
  }

  const selectedFlight = flightsOptions.find((f) => f.id === selectedFlightId);
  const liveTotalPrice = selectedFlight ? selectedFlight.price * seats : 0;

  // Ye handler admin booking form submit karke POST /api/admin/bookings call karta hai. Input: FormEvent. Output: Promise<void>.
  async function handleCreateBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setModalError(null);

    if (!selectedUserId) {
      setModalError("Please select a user first.");
      return;
    }
    if (!selectedFlightId) {
      setModalError("Please select a flight.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
      setModalError("Please select a valid travel date.");
      return;
    }
    if (!runsOnDate) {
      setModalError("The selected flight does not operate on this travel date.");
      return;
    }
    if (passengerName.trim().length < 2) {
      setModalError("Passenger name must be at least 2 characters.");
      return;
    }
    if (
      availableSeatsForDate !== null &&
      seats > availableSeatsForDate
    ) {
      setModalError(
        `Only ${availableSeatsForDate} ${availableSeatsForDate === 1 ? "seat is" : "seats are"} available on this date.`
      );
      return;
    }

    setIsCreating(true);

    try {
      const res = await createAdminBookingApi({
        userId: selectedUserId,
        flightId: selectedFlightId,
        passengerName: passengerName.trim(),
        travelDate,
        seats,
      });

      setIsCreateOpen(false);
      setSelectedUserId("");
      setSelectedFlightId("");
      setTravelDate("");
      setPassengerName("");
      setSeats(1);
      setActionError(null);
      setActionMessage(
        `Booking ${res.booking.bookingCode ?? res.booking.id} (${formatDate(res.booking.travelDate)}) has been created.`
      );
      triggerReload();
    } catch (err) {
      if (err instanceof ApiError) {
        setModalError(err.message);
      } else {
        setModalError("Network error while creating booking.");
      }
    } finally {
      setIsCreating(false);
    }
  }

  const columns: Array<DataTableColumn<Booking>> = [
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
      key: "user",
      header: "User / Passenger",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.passengerName}</p>
          <p className="text-xs text-slate-500">
            {row.user ? `${row.user.name} (${row.user.email})` : "Account"}
          </p>
        </div>
      ),
    },
    {
      key: "flight",
      header: "Flight & Travel Date",
      render: (row) =>
        row.flight ? (
          <div>
            <p className="font-semibold text-slate-800">
              {row.flight.fromCode} → {row.flight.toCode} ({row.flight.flightNumber})
            </p>
            <p className="text-xs text-slate-500">
              Travel: {formatDate(row.travelDate)}
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">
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
      key: "price",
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
    {
      key: "actions",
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
          <span className="text-xs text-slate-400">Cancelled</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">
            Reservations
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            All Bookings
          </h1>
        </div>

        <Button
          onClick={() => {
            setModalError(null);
            setIsCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Book for User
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
              placeholder="Search booking code (SKY...) or passenger name..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <select
            aria-label="Filter bookings by status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setIsLoading(true);
              setStatusFilter(e.target.value);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="all">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <Button type="submit" size="sm" className="h-10">
            Search
          </Button>
        </form>
      </Card>

      <DataTable
        columns={columns}
        data={bookings}
        keyExtractor={(row) => row.id}
        isLoading={isLoading}
        error={error}
        onRetry={triggerReload}
        emptyIcon={<Ticket className="h-7 w-7" aria-hidden="true" />}
        emptyTitle="No bookings found"
        emptyDescription="Create a new booking or adjust your search filters."
        pagination={pagination}
        onPageChange={(nextPage) => {
          setIsLoading(true);
          setPage(nextPage);
        }}
      />

      {isCreateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-book-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <Card padding="lg" className="my-8 w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2
                  id="admin-book-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Create Booking for User
                </h2>
                <p className="text-xs text-slate-500">
                  Reserve seats for the selected user and travel date
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateBooking} className="mt-5 space-y-4">
              <Input
                label="Search Active User"
                name="userSearch"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Type name or email to filter users..."
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-booking-user"
                  className="block text-sm font-medium text-slate-700"
                >
                  Select User
                </label>
                <select
                  id="admin-booking-user"
                  value={selectedUserId}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setSelectedUserId(uid);
                    const found = usersOptions.find((u) => u.id === uid);
                    if (found && !passengerName) {
                      setPassengerName(found.name);
                    }
                  }}
                  required
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                >
                  <option value="">-- Choose a user --</option>
                  {usersOptions.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-booking-flight"
                  className="block text-sm font-medium text-slate-700"
                >
                  Select Flight
                </label>
                <select
                  id="admin-booking-flight"
                  value={selectedFlightId}
                  onChange={(e) => handleFlightSelectChange(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                >
                  <option value="">-- Choose a scheduled flight --</option>
                  {flightsOptions.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.flightNumber}: {f.fromCode} → {f.toCode} (
                      {f.scheduleType === "daily"
                        ? `Daily: ${formatOperatingDays(f.operatingDays)}`
                        : `Special: ${f.date ?? ""}`}
                      ) · {formatPrice(f.price)}
                    </option>
                  ))}
                </select>
              </div>

              {selectedFlight && (
                <div className="space-y-1.5">
                  <Input
                    label="Travel Date"
                    name="travelDate"
                    type="date"
                    min={todayDate || undefined}
                    value={travelDate}
                    disabled={selectedFlight.scheduleType === "special"}
                    onChange={(e) => setTravelDate(e.target.value)}
                    required
                  />
                  {travelDate && (
                    <p
                      className={`text-xs font-medium ${
                        runsOnDate ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {!runsOnDate
                        ? "This flight does not operate on the selected date."
                        : availableSeatsForDate !== null
                          ? `${availableSeatsForDate} seats available on ${formatDate(travelDate)}`
                          : "Checking seat availability..."}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Input
                    label="Passenger Name"
                    name="passengerName"
                    value={passengerName}
                    onChange={(e) => setPassengerName(e.target.value)}
                    placeholder="Passenger full name"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-booking-seats"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Seats
                  </label>
                  <select
                    id="admin-booking-seats"
                    value={seats}
                    onChange={(e) => setSeats(Number(e.target.value))}
                    className="h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  >
                    {Array.from(
                      {
                        length: Math.max(
                          1,
                          Math.min(
                            9,
                            availableSeatsForDate ??
                              selectedFlight?.seatsTotal ??
                              9
                          )
                        ),
                      },
                      (_, idx) => idx + 1
                    ).map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedFlight && (
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
                  <span className="font-medium text-slate-600">
                    Total Server Fare ({formatPrice(selectedFlight.price)} ×{" "}
                    {seats})
                  </span>
                  <span className="text-lg font-bold text-sky-700">
                    {formatPrice(liveTotalPrice)}
                  </span>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <Button
                  variant="outline"
                  disabled={isCreating}
                  onClick={() => setIsCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={isCreating}
                  disabled={!runsOnDate || availableSeatsForDate === 0}
                >
                  Confirm Admin Booking
                </Button>
              </div>
            </form>
          </Card>
        </div>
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
