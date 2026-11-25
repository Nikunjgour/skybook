import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import FlightModel from "@/models/Flight";
import BookingModel from "@/models/Booking";
import { type IUser } from "@/models/User";
import { flightRunsOnDate, getBookedSeatsCount } from "@/lib/flight-availability";
import { adminFlightUpdateSchema, getZodErrorMessage } from "@/lib/validations";
import {
  calculateDuration,
  getTodayDateString,
  getWeekdayFromDateString,
} from "@/lib/utils";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

interface AdminFlightRouteContext {
  params: Promise<{ id: string }>;
}

// Ye helper HH:MM time string ko minutes me convert karta hai. Input: HH:MM string. Output: minutes number.
function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

// Ye helper check karta hai ki populated userId valid IUser object hai ya sirf ObjectId. Input: unknown value. Output: boolean type predicate.
function isPopulatedUser(value: unknown): value is IUser {
  return (
    typeof value === "object" &&
    value !== null &&
    "email" in value &&
    "name" in value
  );
}

// Ye GET handler admin ke liye ek flight aur optional ?date= par us date ki seats (total, booked, available) + bookings return karta hai. Input: route param id aur query date. Output: 200 flight + selectedDate + bookings.
export async function GET(
  request: NextRequest,
  context: AdminFlightRouteContext
) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid flight ID format.", 400);
    }

    const queryDate = (request.nextUrl.searchParams.get("date") ?? "").trim();
    if (queryDate && !/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
      return errorResponse("Date YYYY-MM-DD format me honi chahiye.", 400);
    }

    await connectDB();

    const flight = await FlightModel.findById(id);
    if (!flight) {
      return errorResponse("Flight nahi mili.", 404);
    }

    const todayStr = getTodayDateString();
    const selectedDate =
      queryDate ||
      (flight.scheduleType === "special"
        ? (flight.date ?? todayStr)
        : todayStr);

    const bookingsDocs = await BookingModel.find({
      flightId: id,
      travelDate: selectedDate,
    })
      .populate("userId", "name email")
      .sort({ createdAt: -1 });

    const bookedSeats = bookingsDocs.reduce((sum, booking) => {
      return booking.status === "confirmed" ? sum + booking.seats : sum;
    }, 0);

    const seatsTotal = Math.max(
      1,
      flight.seatsTotal ?? flight.seatsAvailable ?? 60
    );
    const seatsAvailable = Math.max(0, seatsTotal - bookedSeats);
    const runsOnSelectedDate = flightRunsOnDate(flight, selectedDate);

    const bookings = bookingsDocs.map((booking) => {
      const userDoc = isPopulatedUser(booking.userId) ? booking.userId : null;
      return {
        id: booking._id.toString(),
        userId: userDoc
          ? userDoc._id.toString()
          : booking.userId
            ? booking.userId.toString()
            : "",
        flightId: booking.flightId ? booking.flightId.toString() : "",
        passengerName: booking.passengerName,
        travelDate: booking.travelDate || selectedDate,
        seats: booking.seats,
        totalPrice: booking.totalPrice,
        bookingCode: booking.bookingCode,
        status: booking.status,
        createdAt: booking.createdAt.toISOString(),
        user: userDoc
          ? {
              id: userDoc._id.toString(),
              name: userDoc.name,
              email: userDoc.email,
            }
          : null,
      };
    });

    return successResponse(
      {
        flight: {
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
          date:
            flight.scheduleType === "special" ? (flight.date ?? null) : null,
          displayDate: selectedDate,
          departureTime: flight.departureTime,
          arrivalTime: flight.arrivalTime,
          duration: flight.duration,
          price: flight.price,
          seatsTotal,
          bookedSeats,
          seatsAvailable,
          status: flight.status ?? "scheduled",
        },
        selectedDate,
        runsOnSelectedDate,
        bookings,
      },
      200
    );
  } catch (error) {
    return handleServerError(
      error,
      "Flight seats aur bookings fetch karne me error aaya."
    );
  }
}

// Ye PATCH handler admin ko flight scheduleType (daily/special switch ke saath), operatingDays, date, timings, price, status aur seatsTotal edit karne deta hai safety checks ke saath. Input: route param id aur JSON updates. Output: 200 updated flight.
export async function PATCH(
  request: NextRequest,
  context: AdminFlightRouteContext
) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid flight ID format.", 400);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    const parsed = adminFlightUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(getZodErrorMessage(parsed.error), 400);
    }

    await connectDB();

    const existingFlight = await FlightModel.findById(id);
    if (!existingFlight) {
      return errorResponse("Flight nahi mili.", 404);
    }

    const updates = parsed.data;
    const nextFrom = updates.from ?? existingFlight.from;
    const nextTo = updates.to ?? existingFlight.to;
    if (nextFrom.toLowerCase() === nextTo.toLowerCase()) {
      return errorResponse("Origin aur destination ek hi city nahi ho sakte.", 400);
    }

    const nextDeparture = updates.departureTime ?? existingFlight.departureTime;
    const nextArrival = updates.arrivalTime ?? existingFlight.arrivalTime;
    if (timeToMinutes(nextArrival) <= timeToMinutes(nextDeparture)) {
      return errorResponse(
        "Arrival time, departure time ke baad ka hona chahiye.",
        400
      );
    }

    const nextScheduleType =
      updates.scheduleType ?? existingFlight.scheduleType ?? "special";
    const nextOperatingDays =
      nextScheduleType === "daily"
        ? Array.from(
            new Set(
              updates.operatingDays !== undefined
                ? updates.operatingDays
                : existingFlight.operatingDays ?? []
            )
          )
        : [];
    const nextDate =
      nextScheduleType === "special"
        ? (updates.date !== undefined
            ? (updates.date ?? undefined)
            : existingFlight.date)
        : undefined;

    if (nextScheduleType === "daily" && nextOperatingDays.length === 0) {
      return errorResponse(
        "Daily flight ke liye kam se kam ek operating day chunein.",
        400
      );
    }

    if (nextScheduleType === "special" && !nextDate) {
      return errorResponse(
        "Special flight ke liye specific date select karna zaruri hai.",
        400
      );
    }

    const todayStr = getTodayDateString();

    // Check karte hain ki aage ki koi confirmed booking naye schedule se conflict to nahi karti
    const upcomingConfirmed = await BookingModel.find({
      flightId: existingFlight._id,
      status: "confirmed",
      travelDate: { $gte: todayStr },
    });

    for (const booking of upcomingConfirmed) {
      const bDate = booking.travelDate;
      const matchesNewSchedule =
        nextScheduleType === "special"
          ? bDate === nextDate
          : nextOperatingDays.includes(getWeekdayFromDateString(bDate));

      if (!matchesNewSchedule) {
        return errorResponse(
          `Is flight par ${bDate} ki confirmed booking (${booking.bookingCode}) hai jo naye schedule se match nahi karti. Pehle unhe cancel karein.`,
          400
        );
      }
    }

    // Kisi bhi date par max booked seats check karte hain taaki seatsTotal usse kam na ho
    const bookedPerDate = await BookingModel.aggregate<{
      _id: string;
      bookedSeats: number;
    }>([
      {
        $match: {
          flightId: existingFlight._id,
          status: "confirmed",
        },
      },
      { $group: { _id: "$travelDate", bookedSeats: { $sum: "$seats" } } },
    ]);

    const maxBookedOnAnyDate = bookedPerDate.reduce(
      (max, row) => Math.max(max, row.bookedSeats),
      0
    );

    const currentSeatsTotal = Math.max(
      1,
      existingFlight.seatsTotal ?? existingFlight.seatsAvailable ?? 60
    );
    const nextSeatsTotal = updates.seatsTotal ?? currentSeatsTotal;

    if (nextSeatsTotal < maxBookedOnAnyDate) {
      return errorResponse(
        `Total seats (${nextSeatsTotal}) kisi date par already booked seats (${maxBookedOnAnyDate}) se kam nahi ho sakti.`,
        400
      );
    }

    const nextDuration = calculateDuration(nextDeparture, nextArrival);

    existingFlight.airline = updates.airline ?? existingFlight.airline;
    if (updates.airlineCode) existingFlight.airlineCode = updates.airlineCode;
    existingFlight.flightNumber =
      updates.flightNumber ?? existingFlight.flightNumber;
    existingFlight.from = nextFrom;
    if (updates.fromCode) existingFlight.fromCode = updates.fromCode;
    existingFlight.to = nextTo;
    if (updates.toCode) existingFlight.toCode = updates.toCode;
    existingFlight.scheduleType = nextScheduleType;
    existingFlight.operatingDays = nextOperatingDays;
    existingFlight.date = nextDate;
    existingFlight.departureTime = nextDeparture;
    existingFlight.arrivalTime = nextArrival;
    existingFlight.duration = nextDuration;
    // Price aur timing edit sirf flight par hoga; purani bookings ka totalPrice snapshot unchanged rahega
    existingFlight.price = updates.price ?? existingFlight.price;
    existingFlight.seatsTotal = nextSeatsTotal;
    existingFlight.status = updates.status ?? existingFlight.status ?? "scheduled";

    await existingFlight.save();

    const refDate =
      nextScheduleType === "special" ? (nextDate ?? todayStr) : todayStr;
    const bookedRef = await getBookedSeatsCount(existingFlight._id, refDate);

    return successResponse(
      {
        flight: {
          id: existingFlight._id.toString(),
          airline: existingFlight.airline,
          airlineCode: existingFlight.airlineCode,
          flightNumber: existingFlight.flightNumber,
          from: existingFlight.from,
          fromCode: existingFlight.fromCode,
          to: existingFlight.to,
          toCode: existingFlight.toCode,
          scheduleType: existingFlight.scheduleType,
          operatingDays: existingFlight.operatingDays,
          date:
            existingFlight.scheduleType === "special"
              ? (existingFlight.date ?? null)
              : null,
          displayDate: refDate,
          departureTime: existingFlight.departureTime,
          arrivalTime: existingFlight.arrivalTime,
          duration: existingFlight.duration,
          price: existingFlight.price,
          seatsTotal: existingFlight.seatsTotal,
          bookedSeats: bookedRef,
          seatsAvailable: Math.max(0, existingFlight.seatsTotal - bookedRef),
          status: existingFlight.status,
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Flight update karne me error aaya.");
  }
}

// Ye DELETE handler flight ko tabhi delete karta hai jab us par koi confirmed booking na ho; warna 409 error deta hai. Input: route param id. Output: 200 deleted message ya 409 conflict.
export async function DELETE(
  _request: NextRequest,
  context: AdminFlightRouteContext
) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid flight ID format.", 400);
    }

    await connectDB();

    const flight = await FlightModel.findById(id);
    if (!flight) {
      return errorResponse("Flight nahi mili.", 404);
    }

    const confirmedCount = await BookingModel.countDocuments({
      flightId: id,
      status: "confirmed",
    });

    if (confirmedCount > 0) {
      return errorResponse(
        `Is flight par ${confirmedCount} confirmed booking(s) hain. Delete karne se pehle unhe cancel karein ya flight ko cancelled mark karein.`,
        409
      );
    }

    await FlightModel.findByIdAndDelete(id);

    return successResponse(
      { message: "Flight successfully delete ho gayi." },
      200
    );
  } catch (error) {
    return handleServerError(error, "Flight delete karne me error aaya.");
  }
}
