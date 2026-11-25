"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { AlertCircle, Calendar, Repeat, X } from "lucide-react";
import type { AdminFlight, FlightScheduleType, FlightStatus } from "@/types";
import {
  ApiError,
  createAdminFlightApi,
  updateAdminFlightApi,
} from "@/lib/api-client";
import {
  POPULAR_CITIES,
  WEEKDAY_LABELS,
  cn,
  getTodayDateString,
} from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

interface FlightFormProps {
  initialFlight?: AdminFlight | null;
  onClose: () => void;
  onSaved: (flight: AdminFlight, mode: "create" | "edit") => void;
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKENDS = [0, 6];
const EMPTY_SUBSCRIBE = () => () => {};

// Ye helper HH:MM string ko minutes me convert karta hai client validation ke liye. Input: HH:MM string. Output: minutes number.
function toMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

// Ye FlightForm modal component admin ko Daily (operating days ke saath) ya Special (specific date ke saath) flight add aur edit karne deta hai. Input: initialFlight, onClose, onSaved. Output: modal form JSX.
export function FlightForm({
  initialFlight = null,
  onClose,
  onSaved,
}: FlightFormProps) {
  const isEditMode = Boolean(initialFlight);
  const todayDate = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    getTodayDateString,
    () => ""
  );

  const [scheduleType, setScheduleType] = useState<FlightScheduleType>(
    initialFlight?.scheduleType ?? "daily"
  );
  const [operatingDays, setOperatingDays] = useState<number[]>(
    initialFlight?.scheduleType === "daily" &&
      initialFlight.operatingDays.length > 0
      ? initialFlight.operatingDays
      : ALL_DAYS
  );
  const [date, setDate] = useState(initialFlight?.date ?? "");

  const [airline, setAirline] = useState(initialFlight?.airline ?? "");
  const [airlineCode, setAirlineCode] = useState(
    initialFlight?.airlineCode ?? ""
  );
  const [flightNumber, setFlightNumber] = useState(
    initialFlight?.flightNumber ?? ""
  );
  const [from, setFrom] = useState(initialFlight?.from ?? "");
  const [fromCode, setFromCode] = useState(initialFlight?.fromCode ?? "");
  const [to, setTo] = useState(initialFlight?.to ?? "");
  const [toCode, setToCode] = useState(initialFlight?.toCode ?? "");
  const [departureTime, setDepartureTime] = useState(
    initialFlight?.departureTime ?? "09:00"
  );
  const [arrivalTime, setArrivalTime] = useState(
    initialFlight?.arrivalTime ?? "11:15"
  );
  const [price, setPrice] = useState(
    initialFlight ? String(initialFlight.price) : ""
  );
  const [seatsTotal, setSeatsTotal] = useState(
    initialFlight ? String(initialFlight.seatsTotal) : "60"
  );
  const [status, setStatus] = useState<FlightStatus>(
    initialFlight?.status ?? "scheduled"
  );

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Ye function Daily schedule me kisi ek weekday checkbox ko toggle karta hai. Input: weekday number (0-6). Output: void.
  function toggleDay(day: number) {
    setOperatingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  // Ye handler flight fields aur scheduleType validate karke create ya update admin API call karta hai. Input: FormEvent. Output: Promise<void>.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedFrom = from.trim();
    const trimmedTo = to.trim();
    const numPrice = Number(price);
    const numSeats = Number(seatsTotal);

    if (airline.trim().length < 2 || flightNumber.trim().length < 3) {
      setError("Valid airline naam aur flight number enter karein.");
      return;
    }

    if (trimmedFrom.length < 2 || trimmedTo.length < 2) {
      setError("Origin aur destination cities zaruri hain.");
      return;
    }

    if (trimmedFrom.toLowerCase() === trimmedTo.toLowerCase()) {
      setError("From aur To city ek hi nahi ho sakte.");
      return;
    }

    if (scheduleType === "daily" && operatingDays.length === 0) {
      setError("Daily flight ke liye kam se kam ek operating day chunein.");
      return;
    }

    if (scheduleType === "special") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        setError("Special flight ke liye valid date select karein.");
        return;
      }
      if (!isEditMode && todayDate && date < todayDate) {
        setError("Special flight ki date aaj ya aane wale din ki honi chahiye.");
        return;
      }
    }

    if (toMinutes(arrivalTime) <= toMinutes(departureTime)) {
      setError("Arrival time, departure time ke baad ka hona chahiye.");
      return;
    }

    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setError("Price 0 se zyada hona chahiye.");
      return;
    }

    if (!Number.isInteger(numSeats) || numSeats <= 0) {
      setError("Total seats 0 se zyada whole number honi chahiye.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        airline: airline.trim(),
        airlineCode: airlineCode.trim()
          ? airlineCode.trim().toUpperCase()
          : undefined,
        flightNumber: flightNumber.trim().toUpperCase(),
        from: trimmedFrom,
        fromCode: fromCode.trim() ? fromCode.trim().toUpperCase() : undefined,
        to: trimmedTo,
        toCode: toCode.trim() ? toCode.trim().toUpperCase() : undefined,
        scheduleType,
        operatingDays: scheduleType === "daily" ? operatingDays : [],
        date: scheduleType === "special" ? date : undefined,
        departureTime,
        arrivalTime,
        price: numPrice,
        seatsTotal: numSeats,
        status: isEditMode ? status : "scheduled",
      };

      if (initialFlight) {
        const res = await updateAdminFlightApi(initialFlight.id, payload);
        onSaved(res.flight, "edit");
      } else {
        const res = await createAdminFlightApi(payload);
        onSaved(res.flight, "create");
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Flight save karte waqt network error aaya.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="flight-form-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <Card padding="lg" className="my-8 w-full max-w-2xl shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2
              id="flight-form-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              {isEditMode ? "Edit Flight" : "Add New Flight"}
            </h2>
            <p className="text-xs text-slate-500">
              {isEditMode
                ? "Schedule type, timings, fare ya total seats update karein"
                : "Schedule type (Daily / Special), route aur fare enter karein"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <datalist id="admin-city-suggestions">
          {POPULAR_CITIES.map((c) => (
            <option key={c.code} value={c.city}>
              {c.city} ({c.code})
            </option>
          ))}
        </datalist>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Schedule Type
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setScheduleType("daily")}
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-all",
                  scheduleType === "daily"
                    ? "border-sky-600 bg-sky-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-sky-300"
                )}
              >
                <Repeat className="h-4 w-4" aria-hidden="true" />
                Daily / Regular
              </button>

              <button
                type="button"
                onClick={() => setScheduleType("special")}
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-all",
                  scheduleType === "special"
                    ? "border-sky-600 bg-sky-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-sky-300"
                )}
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Special (One-time)
              </button>
            </div>

            {scheduleType === "daily" ? (
              <div className="mt-3 space-y-2.5 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Operating Days
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOperatingDays(ALL_DAYS)}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700"
                    >
                      Every day
                    </button>
                    <button
                      type="button"
                      onClick={() => setOperatingDays(WEEKDAYS)}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700"
                    >
                      Weekdays
                    </button>
                    <button
                      type="button"
                      onClick={() => setOperatingDays(WEEKENDS)}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700"
                    >
                      Weekends
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {WEEKDAY_LABELS.map((item) => {
                    const active = operatingDays.includes(item.day);
                    return (
                      <label
                        key={item.day}
                        className={cn(
                          "flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-colors",
                          active
                            ? "border-sky-500 bg-sky-50 text-sky-700"
                            : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleDay(item.day)}
                          className="sr-only"
                        />
                        {item.short}
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-3 pt-2">
                <Input
                  label="Special Flight Date"
                  name="date"
                  type="date"
                  min={!isEditMode && todayDate ? todayDate : undefined}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Airline"
              name="airline"
              value={airline}
              onChange={(e) => setAirline(e.target.value)}
              placeholder="IndiGo"
              required
            />
            <Input
              label="Airline Code"
              name="airlineCode"
              value={airlineCode}
              onChange={(e) => setAirlineCode(e.target.value)}
              placeholder="6E (optional)"
              maxLength={4}
            />
            <Input
              label="Flight Number"
              name="flightNumber"
              value={flightNumber}
              onChange={(e) => setFlightNumber(e.target.value)}
              placeholder="6E-501"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <Input
                label="From City"
                name="from"
                list="admin-city-suggestions"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                placeholder="Delhi"
                required
              />
            </div>
            <Input
              label="From Code"
              name="fromCode"
              value={fromCode}
              onChange={(e) => setFromCode(e.target.value)}
              placeholder="DEL"
              maxLength={4}
            />
            <div className="hidden sm:block" />
            <div className="sm:col-span-2">
              <Input
                label="To City"
                name="to"
                list="admin-city-suggestions"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="Mumbai"
                required
              />
            </div>
            <Input
              label="To Code"
              name="toCode"
              value={toCode}
              onChange={(e) => setToCode(e.target.value)}
              placeholder="BOM"
              maxLength={4}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Departure Time"
              name="departureTime"
              type="time"
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
              required
            />
            <Input
              label="Arrival Time"
              name="arrivalTime"
              type="time"
              value={arrivalTime}
              onChange={(e) => setArrivalTime(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Price (₹)"
              name="price"
              type="number"
              min={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="4999"
              required
            />
            <Input
              label="Total Seats (per date)"
              name="seatsTotal"
              type="number"
              min={1}
              max={500}
              value={seatsTotal}
              onChange={(e) => setSeatsTotal(e.target.value)}
              required
            />
            {isEditMode && (
              <div className="space-y-1.5">
                <label
                  htmlFor="flight-status-select"
                  className="block text-sm font-medium text-slate-700"
                >
                  Flight Status
                </label>
                <select
                  id="flight-status-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as FlightStatus)}
                  className="h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {isEditMode ? "Save Changes" : "Create Flight"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
