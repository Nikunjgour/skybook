import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import FlightModel from "@/models/Flight";
import BookingModel from "@/models/Booking";
import { type IUser } from "@/models/User";
import { adminFlightUpdateSchema, getZodErrorMessage } from "@/lib/validations";
import { calculateDuration } from "@/lib/utils";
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

// Ye GET handler admin ke liye ek flight ki seats summary (total, booked, available) aur us flight ki saari bookings return karta hai. Input: route param id. Output: 200 flight + bookings list.
export async function GET(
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

    const bookingsDocs = await BookingModel.find({ flightId: id })
      .populate("userId", "name email")
      .sort({ createdAt: -1 });

    const bookedSeats = bookingsDocs.reduce((sum, booking) => {
      return booking.status === "confirmed" ? sum + booking.seats : sum;
    }, 0);

    const seatsTotal =
      flight.seatsTotal ?? Math.max(flight.seatsAvailable + bookedSeats, 1);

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
          date: flight.date,
          departureTime: flight.departureTime,
          arrivalTime: flight.arrivalTime,
          duration: flight.duration,
          price: flight.price,
          seatsTotal,
          bookedSeats,
          seatsAvailable: flight.seatsAvailable,
          status: flight.status ?? "scheduled",
        },
        bookings,
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Flight seats aur bookings fetch karne me error aaya.");
  }
}

// Ye PATCH handler admin ko flight schedule, price, status aur seatsTotal update karne deta hai (booked seats aur validations check karke). Input: route param id aur JSON updates. Output: 200 updated flight.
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

    // Confirmed bookings ki total booked seats count karte hain taaki seatsTotal usse kam na ho
    const bookedAgg = await BookingModel.aggregate<{ bookedSeats: number }>([
      {
        $match: {
          flightId: existingFlight._id,
          status: "confirmed",
        },
      },
      { $group: { _id: null, bookedSeats: { $sum: "$seats" } } },
    ]);
    const bookedSeats = bookedAgg[0]?.bookedSeats ?? 0;

    const currentSeatsTotal =
      existingFlight.seatsTotal ??
      Math.max(existingFlight.seatsAvailable + bookedSeats, 1);
    const nextSeatsTotal = updates.seatsTotal ?? currentSeatsTotal;

    if (nextSeatsTotal < bookedSeats) {
      return errorResponse(
        `Total seats (${nextSeatsTotal}) pehle se booked seats (${bookedSeats}) se kam nahi ho sakti.`,
        400
      );
    }

    const nextSeatsAvailable = nextSeatsTotal - bookedSeats;
    const nextDuration = calculateDuration(nextDeparture, nextArrival);

    existingFlight.airline = updates.airline ?? existingFlight.airline;
    if (updates.airlineCode) existingFlight.airlineCode = updates.airlineCode;
    existingFlight.flightNumber =
      updates.flightNumber ?? existingFlight.flightNumber;
    existingFlight.from = nextFrom;
    if (updates.fromCode) existingFlight.fromCode = updates.fromCode;
    existingFlight.to = nextTo;
    if (updates.toCode) existingFlight.toCode = updates.toCode;
    existingFlight.date = updates.date ?? existingFlight.date;
    existingFlight.departureTime = nextDeparture;
    existingFlight.arrivalTime = nextArrival;
    existingFlight.duration = nextDuration;
    // Price change sirf aage ki nayi bookings pe lagu hoga; purani bookings ka totalPrice nahi badalte
    existingFlight.price = updates.price ?? existingFlight.price;
    existingFlight.seatsTotal = nextSeatsTotal;
    existingFlight.seatsAvailable = nextSeatsAvailable;
    existingFlight.status = updates.status ?? existingFlight.status ?? "scheduled";

    await existingFlight.save();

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
          date: existingFlight.date,
          departureTime: existingFlight.departureTime,
          arrivalTime: existingFlight.arrivalTime,
          duration: existingFlight.duration,
          price: existingFlight.price,
          seatsTotal: existingFlight.seatsTotal,
          bookedSeats,
          seatsAvailable: existingFlight.seatsAvailable,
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
