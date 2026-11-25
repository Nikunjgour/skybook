"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import type { TimeSlot } from "@/types";
import { formatPrice } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

interface FlightFiltersProps {
  availableAirlines: string[];
  maxAvailablePrice: number;
  selectedAirlines: string[];
  selectedTimeSlots: TimeSlot[];
  selectedMaxPrice: number;
  selectedSort: string;
}

const TIME_SLOT_OPTIONS: Array<{ value: TimeSlot; label: string; range: string }> = [
  { value: "morning", label: "Morning", range: "05:00 – 12:00" },
  { value: "afternoon", label: "Afternoon", range: "12:00 – 17:00" },
  { value: "evening", label: "Evening", range: "17:00 – 21:00" },
  { value: "night", label: "Night", range: "21:00 – 05:00" },
];

// Ye FlightFilters component price, airline, time slot aur sorting (price, duration, departure) URL query me sync karta hai. Input: FlightFiltersProps. Output: filter sidebar JSX.
export function FlightFilters({
  availableAirlines,
  maxAvailablePrice,
  selectedAirlines,
  selectedTimeSlots,
  selectedMaxPrice,
  selectedSort,
}: FlightFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [mobileOpen, setMobileOpen] = useState(false);

  const safeSliderMax = Math.max(3000, maxAvailablePrice);

  // Ye helper filter parameters update karke URL query replace karta hai. Input: partial filter updates. Output: void.
  function updateFilters(updates: {
    airlines?: string[];
    timeSlots?: TimeSlot[];
    maxPrice?: number | null;
    sort?: string;
  }) {
    const params = new URLSearchParams(searchParams.toString());

    if (updates.airlines !== undefined) {
      if (updates.airlines.length > 0) {
        params.set("airlines", updates.airlines.join(","));
      } else {
        params.delete("airlines");
      }
    }

    if (updates.timeSlots !== undefined) {
      if (updates.timeSlots.length > 0) {
        params.set("timeSlots", updates.timeSlots.join(","));
      } else {
        params.delete("timeSlots");
      }
    }

    if (updates.maxPrice !== undefined) {
      if (updates.maxPrice !== null && updates.maxPrice < safeSliderMax) {
        params.set("maxPrice", String(updates.maxPrice));
      } else {
        params.delete("maxPrice");
      }
    }

    if (updates.sort !== undefined) {
      if (updates.sort && updates.sort !== "price-asc") {
        params.set("sort", updates.sort);
      } else {
        params.delete("sort");
      }
    }

    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `/flights?${query}` : "/flights", {
        scroll: false,
      });
    });
  }

  // Ye function airline filter checkbox toggle karta hai. Input: airline name string. Output: void.
  function toggleAirline(airline: string) {
    const next = selectedAirlines.includes(airline)
      ? selectedAirlines.filter((item) => item !== airline)
      : [...selectedAirlines, airline];
    updateFilters({ airlines: next });
  }

  // Ye function departure time slot checkbox toggle karta hai. Input: TimeSlot string. Output: void.
  function toggleTimeSlot(slot: TimeSlot) {
    const next = selectedTimeSlots.includes(slot)
      ? selectedTimeSlots.filter((item) => item !== slot)
      : [...selectedTimeSlots, slot];
    updateFilters({ timeSlots: next });
  }

  // Ye function saare active filters ko default par reset karta hai. Input: koi nahi. Output: void.
  function handleReset() {
    updateFilters({
      airlines: [],
      timeSlots: [],
      maxPrice: null,
      sort: "price-asc",
    });
  }

  const hasActiveFilters =
    selectedAirlines.length > 0 ||
    selectedTimeSlots.length > 0 ||
    selectedMaxPrice < safeSliderMax ||
    selectedSort !== "price-asc";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4 text-sky-600" aria-hidden="true" />
          {mobileOpen ? "Hide Filters" : "Filter Flights"}
        </button>
        {isPending && <Spinner size="sm" label="Updating filters" />}
      </div>

      <Card padding="md" className={mobileOpen ? "block" : "hidden lg:block"}>
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal
              className="h-4 w-4 text-sky-600"
              aria-hidden="true"
            />
            <h2 className="text-base font-bold text-slate-900">Filters</h2>
            {isPending && <Spinner size="sm" label="Updating results" />}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>

        <div className="mt-5 space-y-6">
          <div>
            <label
              htmlFor="sort-flights"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Sort By
            </label>
            <select
              id="sort-flights"
              value={selectedSort}
              onChange={(e) => updateFilters({ sort: e.target.value })}
              className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="duration-asc">Duration: Shortest First</option>
              <option value="time-asc">Departure: Earliest First</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="max-price-range"
                className="text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Max Price
              </label>
              <span className="text-sm font-bold text-sky-700">
                {formatPrice(selectedMaxPrice)}
              </span>
            </div>
            <input
              id="max-price-range"
              type="range"
              min={3000}
              max={safeSliderMax}
              step={250}
              value={Math.min(safeSliderMax, selectedMaxPrice)}
              onChange={(e) =>
                updateFilters({ maxPrice: Number(e.target.value) })
              }
              className="mt-3 w-full cursor-pointer accent-sky-600"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>{formatPrice(3000)}</span>
              <span>{formatPrice(safeSliderMax)}</span>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Airlines
            </p>
            {availableAirlines.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">No airlines loaded</p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {availableAirlines.map((airline) => {
                  const checked = selectedAirlines.includes(airline);
                  return (
                    <label
                      key={airline}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg py-1 text-sm text-slate-700 hover:text-slate-900"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAirline(airline)}
                        className="h-4 w-4 rounded border-slate-300 text-sky-600 accent-sky-600 focus:ring-sky-500"
                      />
                      <span className="font-medium">{airline}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Departure Time
            </p>
            <div className="mt-2.5 space-y-2">
              {TIME_SLOT_OPTIONS.map((slot) => {
                const checked = selectedTimeSlots.includes(slot.value);
                return (
                  <label
                    key={slot.value}
                    className="flex cursor-pointer items-center justify-between rounded-lg py-1 text-sm text-slate-700 hover:text-slate-900"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTimeSlot(slot.value)}
                        className="h-4 w-4 rounded border-slate-300 text-sky-600 accent-sky-600 focus:ring-sky-500"
                      />
                      <span className="font-medium">{slot.label}</span>
                    </span>
                    <span className="text-xs text-slate-400">{slot.range}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
