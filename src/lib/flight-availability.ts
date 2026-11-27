import mongoose, { type Types } from "mongoose";
import type { Flight } from "@/types";
import FlightModel, { type IFlight } from "@/models/Flight";
import { type IUser } from "@/models/User";
import BookingModel, {
  generateBookingCode,
  type IBooking,
} from "@/models/Booking";
import { getTodayDateString, getWeekdayFromDateString } from "@/lib/utils";

// Ye helper check karta hai ki populated flightId field ek valid IFlight document hai ya sirf ObjectId. Input: unknown value. Output: boolean type predicate.
export function isPopulatedFlight(value: unknown): value is IFlight {
  return (
    typeof value === "object" &&
    value !== null &&
    "airline" in value &&
    "flightNumber" in value
  );
}

// Ye helper check karta hai ki populated userId field ek valid IUser summary object hai ya sirf ObjectId. Input: unknown value. Output: boolean type predicate.
export function isPopulatedUser(value: unknown): value is IUser {
  return (
    typeof value === "object" &&
    value !== null &&
    "email" in value &&
    "name" in value
  );
}

// Ye helper Mongoose IFlight document ko safe JSON-serializable Flight object me convert karta hai. Input: IFlight doc aur optional displayDate/seatsAvailable. Output: Flight object.
export function serializeFlight(
  flight: IFlight,
  options: { displayDate?: string | null; seatsAvailable?: number } = {}
): Flight {
  const seatsTotal = Math.max(
    1,
    flight.seatsTotal ?? flight.seatsAvailable ?? 60
  );
  return {
    id: flight._id.toString(),
    airline: flight.airline,
    airlineCode: flight.airlineCode,
    flightNumber: flight.flightNumber,
    from: flight.from,
    fromCode: flight.fromCode,
    to: flight.to,
    toCode: flight.toCode,
    scheduleType: flight.scheduleType ?? "special",
    operatingDays: flight.operatingDays ?? [],
    date: flight.scheduleType === "special" ? (flight.date ?? null) : null,
    displayDate: options.displayDate ?? null,
    departureTime: flight.departureTime,
    arrivalTime: flight.arrivalTime,
    duration: flight.duration,
    price: flight.price,
    seatsTotal,
    seatsAvailable:
      options.seatsAvailable ?? flight.seatsAvailable ?? seatsTotal,
    status: flight.status ?? "scheduled",
  };
}

type ScheduleFlightLike = Pick<
  IFlight | Flight,
  "scheduleType" | "operatingDays" | "date" | "status"
>;

// Ye helper check karta hai ki flight di gayi YYYY-MM-DD date ko operate karti hai ya nahi. Input: flight object aur dateStr. Output: boolean.
export function flightRunsOnDate(
  flight: ScheduleFlightLike,
  dateStr: string
): boolean {
  if (flight.status === "cancelled") {
    return false;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }

  if (flight.scheduleType === "special") {
    return flight.date === dateStr;
  }

  const weekday = getWeekdayFromDateString(dateStr);
  return (
    Array.isArray(flight.operatingDays) &&
    flight.operatingDays.includes(weekday)
  );
}

// Ye function kisi flight ke liye aane wali agle `count` operating dates (YYYY-MM-DD) return karta hai. Input: flight, count (default 14), optional start date. Output: date strings array.
export function getNextDates(
  flight: ScheduleFlightLike,
  count = 14,
  fromDateStr?: string
): string[] {
  if (flight.status === "cancelled") {
    return [];
  }

  const startStr = fromDateStr ?? getTodayDateString();
  if (flight.scheduleType === "special") {
    if (flight.date && flight.date >= startStr) {
      return [flight.date];
    }
    return [];
  }

  const [y, m, d] = startStr.split("-").map(Number);
  if (!y || !m || !d) return [];

  const dates: string[] = [];
  for (let offset = 0; offset < 60 && dates.length < count; offset += 1) {
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    const candidate = `${yy}-${mm}-${dd}`;
    if (flightRunsOnDate(flight, candidate)) {
      dates.push(candidate);
    }
  }

  return dates;
}

// Ye helper ek flight aur specific travelDate ke liye confirmed bookings ki total seats calculate karta hai. Input: flightId, travelDate, optional session. Output: booked seats count.
export async function getBookedSeatsCount(
  flightId: string | Types.ObjectId,
  travelDate: string,
  session?: mongoose.ClientSession
): Promise<number> {
  const objectId =
    typeof flightId === "string"
      ? new mongoose.Types.ObjectId(flightId)
      : flightId;

  const agg = BookingModel.aggregate<{ bookedSeats: number }>([
    {
      $match: {
        flightId: objectId,
        travelDate,
        status: "confirmed",
      },
    },
    { $group: { _id: null, bookedSeats: { $sum: "$seats" } } },
  ]);

  if (session) {
    agg.session(session);
  }

  const result = await agg;
  return result[0]?.bookedSeats ?? 0;
}

// Ye helper multiple flights ke liye ek specific travelDate par confirmed booked seats ka Map return karta hai. Input: flightIds array aur travelDate. Output: Map<flightId, bookedSeats>.
export async function getBookedSeatsMapForDate(
  flightIds: Types.ObjectId[],
  travelDate: string
): Promise<Map<string, number>> {
  if (flightIds.length === 0) {
    return new Map();
  }

  const agg = await BookingModel.aggregate<{
    _id: Types.ObjectId;
    bookedSeats: number;
  }>([
    {
      $match: {
        flightId: { $in: flightIds },
        travelDate,
        status: "confirmed",
      },
    },
    { $group: { _id: "$flightId", bookedSeats: { $sum: "$seats" } } },
  ]);

  const map = new Map<string, number>();
  for (const row of agg) {
    map.set(row._id.toString(), row.bookedSeats);
  }
  return map;
}

export interface FlightAvailabilityResult {
  flight: IFlight | null;
  seatsTotal: number;
  bookedSeats: number;
  seatsAvailable: number;
}

// Ye function kisi flight aur travelDate ke liye total, booked aur available seats calculate karta hai. Input: flightId aur travelDate. Output: FlightAvailabilityResult.
export async function getAvailableSeats(
  flightId: string,
  travelDate: string
): Promise<FlightAvailabilityResult> {
  if (!mongoose.Types.ObjectId.isValid(flightId)) {
    return { flight: null, seatsTotal: 0, bookedSeats: 0, seatsAvailable: 0 };
  }

  const flight = await FlightModel.findById(flightId);
  if (!flight) {
    return { flight: null, seatsTotal: 0, bookedSeats: 0, seatsAvailable: 0 };
  }

  const seatsTotal = Math.max(1, flight.seatsTotal ?? flight.seatsAvailable ?? 60);
  const bookedSeats = await getBookedSeatsCount(flight._id, travelDate);
  const seatsAvailable = Math.max(0, seatsTotal - bookedSeats);

  return {
    flight,
    seatsTotal,
    bookedSeats,
    seatsAvailable,
  };
}

// Per-(flightId, travelDate) in-memory mutex standalone MongoDB fallback ke liye taaki concurrent bookings overbook na karein
const bookingLocks = new Map<string, Promise<void>>();

// Ye helper same flight + travelDate ke concurrent calls ko serialize karta hai. Input: lock key aur task callback. Output: Promise<T>.
async function withDateLock<T>(
  key: string,
  task: () => Promise<T>
): Promise<T> {
  const prev = bookingLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  bookingLocks.set(key, next);

  await prev;
  try {
    return await task();
  } finally {
    release();
    if (bookingLocks.get(key) === next) {
      bookingLocks.delete(key);
    }
  }
}

export type CreateDateBookingResult =
  | {
      ok: true;
      booking: IBooking;
      flight: IFlight;
      seatsAvailable: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

// Ye function transaction + concurrency guard ke saath travelDate ke liye seats check karke server-priced booking create karta hai. Input: { userId, flightId, passengerName, travelDate, seats }. Output: CreateDateBookingResult.
export async function createDateBookingSafely(input: {
  userId: string;
  flightId: string;
  passengerName: string;
  travelDate: string;
  seats: number;
}): Promise<CreateDateBookingResult> {
  const { userId, flightId, passengerName, travelDate, seats } = input;

  if (!mongoose.Types.ObjectId.isValid(flightId)) {
    return { ok: false, status: 400, error: "Invalid flight ID format." };
  }

  const todayStr = getTodayDateString();
  if (travelDate < todayStr) {
    return {
      ok: false,
      status: 400,
      error: "Bookings cannot be made for past dates.",
    };
  }

  const flight = await FlightModel.findById(flightId);
  if (!flight) {
    return { ok: false, status: 404, error: "Flight not found." };
  }

  if (flight.status === "cancelled") {
    return { ok: false, status: 400, error: "This flight has been cancelled." };
  }

  if (!flightRunsOnDate(flight, travelDate)) {
    return {
      ok: false,
      status: 400,
      error: "This flight does not operate on the selected travel date.",
    };
  }

  const seatsTotal = Math.max(1, flight.seatsTotal ?? flight.seatsAvailable ?? 60);
  const totalPrice = flight.price * seats;
  const lockKey = `${flightId}:${travelDate}`;

  return withDateLock(lockKey, async () => {
    const session = await mongoose.startSession();
    try {
      let created: IBooking | null = null;
      let remainingAfter = 0;

      try {
        await session.withTransaction(async () => {
          const booked = await getBookedSeatsCount(
            flight._id,
            travelDate,
            session
          );
          const available = Math.max(0, seatsTotal - booked);
          if (available < seats) {
            throw new Error(`INSUFFICIENT_SEATS:${available}`);
          }

          const docs = await BookingModel.create(
            [
              {
                userId: new mongoose.Types.ObjectId(userId),
                flightId: flight._id,
                passengerName,
                travelDate,
                seats,
                totalPrice,
                bookingCode: generateBookingCode(),
                status: "confirmed",
              },
            ],
            { session }
          );
          created = docs[0];
          remainingAfter = available - seats;
        });
      } catch (txError) {
        const msg = txError instanceof Error ? txError.message : "";
        if (msg.startsWith("INSUFFICIENT_SEATS:")) {
          const left = Number(msg.split(":")[1] ?? 0);
          return {
            ok: false,
            status: 400,
            error:
              left === 0
                ? "All seats for this travel date are sold out."
                : `Only ${left} ${left === 1 ? "seat is" : "seats are"} available for this date.`,
          };
        }

        // Agar standalone MongoDB ho jo transactions support na kare to lock + post-insert verification fallback chalate hain
        const isTxUnsupported =
          msg.includes("Transaction numbers") ||
          msg.includes("replica set") ||
          msg.includes("mongos");
        if (!isTxUnsupported) {
          throw txError;
        }

        const bookedBefore = await getBookedSeatsCount(flight._id, travelDate);
        const availableBefore = Math.max(0, seatsTotal - bookedBefore);
        if (availableBefore < seats) {
          return {
            ok: false,
            status: 400,
            error:
              availableBefore === 0
                ? "All seats for this travel date are sold out."
                : `Only ${availableBefore} ${availableBefore === 1 ? "seat is" : "seats are"} available for this date.`,
          };
        }

        const doc = await BookingModel.create({
          userId: new mongoose.Types.ObjectId(userId),
          flightId: flight._id,
          passengerName,
          travelDate,
          seats,
          totalPrice,
          bookingCode: generateBookingCode(),
          status: "confirmed",
        });

        const bookedAfter = await getBookedSeatsCount(flight._id, travelDate);
        if (bookedAfter > seatsTotal) {
          await BookingModel.findByIdAndDelete(doc._id);
          return {
            ok: false,
            status: 400,
            error: "Not enough seats remain due to a concurrent booking. Please try again.",
          };
        }

        created = doc;
        remainingAfter = Math.max(0, seatsTotal - bookedAfter);
      }

      if (!created) {
        return { ok: false, status: 500, error: "Unable to create booking. Please try again." };
      }

      return {
        ok: true,
        booking: created,
        flight,
        seatsAvailable: remainingAfter,
      };
    } finally {
      await session.endSession();
    }
  });
}
