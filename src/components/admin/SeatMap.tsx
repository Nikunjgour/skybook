import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

interface SeatMapProps {
  seatsTotal: number;
  bookedSeats: number;
  seatsAvailable: number;
}

const SEAT_COLUMNS = ["A", "B", "C", "D", "E", "F"];

// Ye SeatMap component flight ki total, booked aur available seats ko occupancy bar aur visual cabin grid me dikhata hai. Input: seatsTotal, bookedSeats, seatsAvailable. Output: seat map Card JSX.
export function SeatMap({
  seatsTotal,
  bookedSeats,
  seatsAvailable,
}: SeatMapProps) {
  const safeTotal = Math.max(1, seatsTotal);
  const clampedBooked = Math.min(safeTotal, Math.max(0, bookedSeats));
  const occupancyPercent = Math.round((clampedBooked / safeTotal) * 100);
  const totalRows = Math.ceil(safeTotal / 6);

  return (
    <Card padding="lg">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Seat Occupancy &amp; Cabin Map
          </h2>
          <p className="text-xs text-slate-500">
            Visual distribution of booked vs available seats
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="h-3 w-3 rounded bg-sky-600" />
            Booked ({bookedSeats})
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="h-3 w-3 rounded border border-slate-300 bg-slate-100" />
            Available ({seatsAvailable})
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-500">Total Seats</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{seatsTotal}</p>
        </div>
        <div className="rounded-xl bg-sky-50 p-3">
          <p className="text-xs font-medium text-sky-700">Booked</p>
          <p className="mt-1 text-xl font-bold text-sky-700">{bookedSeats}</p>
        </div>
        <div className="rounded-xl bg-emerald-50 p-3">
          <p className="text-xs font-medium text-emerald-700">Available</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">
            {seatsAvailable}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600">
          <label htmlFor="seat-occupancy-progress">Occupancy</label>
          <span>{occupancyPercent}% filled</span>
        </div>
        <progress
          id="seat-occupancy-progress"
          value={occupancyPercent}
          max={100}
          className="h-3 w-full overflow-hidden rounded-full bg-slate-100 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-sky-600 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-sky-600"
        />
      </div>

      <div className="mt-6 max-h-72 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
        <div className="mx-auto max-w-sm space-y-2">
          {Array.from({ length: totalRows }, (_, rowIndex) => {
            const rowNumber = rowIndex + 1;
            return (
              <div
                key={rowNumber}
                className="flex items-center justify-between gap-2"
              >
                <span className="w-6 text-right font-mono text-[11px] font-semibold text-slate-400">
                  {rowNumber}
                </span>
                <div className="grid flex-1 grid-cols-6 gap-1.5">
                  {SEAT_COLUMNS.map((col, colIndex) => {
                    const seatIndex = rowIndex * 6 + colIndex;
                    if (seatIndex >= safeTotal) {
                      return <span key={col} className="h-7" />;
                    }
                    const isBooked = seatIndex < clampedBooked;
                    return (
                      <span
                        key={col}
                        title={`Seat ${rowNumber}${col} — ${isBooked ? "Booked" : "Available"}`}
                        className={cn(
                          "flex h-7 items-center justify-center rounded-md text-[10px] font-bold",
                          isBooked
                            ? "bg-sky-600 text-white"
                            : "border border-slate-200 bg-white text-slate-500",
                          colIndex === 2 ? "mr-1.5" : ""
                        )}
                      >
                        {rowNumber}
                        {col}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
