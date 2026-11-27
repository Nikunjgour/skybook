import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import FlightModel from "@/models/Flight";
import BookingModel from "@/models/Booking";
import {
  flightRunsOnDate,
  getBookedSeatsCount,
  getNextDates,
  isPopulatedUser,
  serializeFlight,
} from "@/lib/flight-availability";
import { adminFlightUpdateSchema, getZodErrorMessage } from "@/lib/validations";
import {
  calculateDuration,
  getTodayDateString,
  getWeekdayFromDateString,
  timeToMinutes,
} from "@/lib/utils";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Admin flight date-wise seat map aur bookings live rakhne ke liye dynamic force karte hain
export const dynamic = "force-dynamic";

interface AdminFlightRouteContext {
  params: Promise<{ id: string }>;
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
      return errorResponse("Date must be in YYYY-MM-DD format.", 400);
    }

    await connectDB();

    const flight = await FlightModel.findById(id);
    if (!flight) {
      return errorResponse("Flight not found.", 404);
    }

    const todayStr = getTodayDateString();
    const selectedDate =
      queryDate ||
      (flight.scheduleType === "special"
        ? (flight.date ?? todayStr)
        : (getNextDates(flight, 1, todayStr)[0] ?? todayStr));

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
          ...serializeFlight(flight, {
            displayDate: selectedDate,
            seatsAvailable,
          }),
          bookedSeats,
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
      "Failed to fetch flight seats and bookings."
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
      return errorResponse("Flight not found.", 404);
    }

    const updates = parsed.data;
    const nextFrom = updates.from ?? existingFlight.from;
    const nextTo = updates.to ?? existingFlight.to;
    if (nextFrom.toLowerCase() === nextTo.toLowerCase()) {
      return errorResponse("Origin and destination cities cannot be the same.", 400);
    }

    const nextDeparture = updates.departureTime ?? existingFlight.departureTime;
    const nextArrival = updates.arrivalTime ?? existingFlight.arrivalTime;
    if (timeToMinutes(nextArrival) <= timeToMinutes(nextDeparture)) {
      return errorResponse(
        "Arrival time must be after departure time.",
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
        "Select at least one operating day for a daily flight.",
        400
      );
    }

    if (nextScheduleType === "special" && !nextDate) {
      return errorResponse(
        "A specific date is required for a special flight.",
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
          `Confirmed booking ${booking.bookingCode} on ${bDate} conflicts with the new schedule. Please cancel conflicting bookings first.`,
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
        `Total seats (${nextSeatsTotal}) cannot be less than already booked seats (${maxBookedOnAnyDate}) on an existing date.`,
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
          ...serializeFlight(existingFlight, {
            displayDate: refDate,
            seatsAvailable: Math.max(0, existingFlight.seatsTotal - bookedRef),
          }),
          bookedSeats: bookedRef,
          status: existingFlight.status,
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Failed to update flight.");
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
      return errorResponse("Flight not found.", 404);
    }

    const confirmedCount = await BookingModel.countDocuments({
      flightId: id,
      status: "confirmed",
    });

    if (confirmedCount > 0) {
      return errorResponse(
        `This flight has ${confirmedCount} confirmed booking(s). Please cancel them first or mark the flight as cancelled.`,
        409
      );
    }

    await FlightModel.findByIdAndDelete(id);

    return successResponse(
      { message: "Flight deleted successfully." },
      200
    );
  } catch (error) {
    return handleServerError(error, "Failed to delete flight.");
  }
}
