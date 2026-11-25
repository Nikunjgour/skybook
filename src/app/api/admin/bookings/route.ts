import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import BookingModel, { generateBookingCode } from "@/models/Booking";
import FlightModel, { type IFlight } from "@/models/Flight";
import UserModel, { type IUser } from "@/models/User";
import { adminCreateBookingSchema, getZodErrorMessage } from "@/lib/validations";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Ye helper regex special characters ko escape karta hai safe search ke liye. Input: text string. Output: escaped regex string.
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Ye helper check karta hai ki populated flightId valid IFlight document hai. Input: unknown value. Output: boolean type predicate.
function isPopulatedFlight(value: unknown): value is IFlight {
  return (
    typeof value === "object" &&
    value !== null &&
    "airline" in value &&
    "flightNumber" in value
  );
}

// Ye helper check karta hai ki populated userId valid IUser summary hai. Input: unknown value. Output: boolean type predicate.
function isPopulatedUser(value: unknown): value is IUser {
  return (
    typeof value === "object" &&
    value !== null &&
    "email" in value &&
    "name" in value
  );
}

// Ye GET handler admin ko saari bookings status, flightId, userId, search aur pagination ke saath return karta hai. Input: query params. Output: 200 bookings + pagination.
export async function GET(request: NextRequest) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { searchParams } = request.nextUrl;
    const status = (searchParams.get("status") ?? "all").trim();
    const flightId = (searchParams.get("flightId") ?? "").trim();
    const userId = (searchParams.get("userId") ?? "").trim();
    const search = (searchParams.get("search") ?? "").trim();
    const pageRaw = Number(searchParams.get("page") ?? "1");
    const limitRaw = Number(searchParams.get("limit") ?? "10");

    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(50, Math.floor(limitRaw))
        : 10;

    await connectDB();

    const conditions: Array<Record<string, unknown>> = [];

    if (status === "confirmed" || status === "cancelled") {
      conditions.push({ status });
    }

    if (flightId) {
      if (!mongoose.Types.ObjectId.isValid(flightId)) {
        return errorResponse("Invalid flightId filter.", 400);
      }
      conditions.push({ flightId });
    }

    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return errorResponse("Invalid userId filter.", 400);
      }
      conditions.push({ userId });
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      conditions.push({
        $or: [{ bookingCode: regex }, { passengerName: regex }],
      });
    }

    const query = conditions.length > 0 ? { $and: conditions } : {};

    const [total, bookingsDocs] = await Promise.all([
      BookingModel.countDocuments(query),
      BookingModel.find(query)
        .populate("userId", "name email")
        .populate("flightId")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ]);

    const bookings = bookingsDocs.map((booking) => {
      const flightDoc = isPopulatedFlight(booking.flightId)
        ? booking.flightId
        : null;
      const userDoc = isPopulatedUser(booking.userId) ? booking.userId : null;

      return {
        id: booking._id.toString(),
        userId: userDoc
          ? userDoc._id.toString()
          : booking.userId
            ? booking.userId.toString()
            : "",
        flightId: flightDoc
          ? flightDoc._id.toString()
          : booking.flightId
            ? booking.flightId.toString()
            : "",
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
        flight: flightDoc
          ? {
              id: flightDoc._id.toString(),
              airline: flightDoc.airline,
              airlineCode: flightDoc.airlineCode,
              flightNumber: flightDoc.flightNumber,
              from: flightDoc.from,
              fromCode: flightDoc.fromCode,
              to: flightDoc.to,
              toCode: flightDoc.toCode,
              date: flightDoc.date,
              departureTime: flightDoc.departureTime,
              arrivalTime: flightDoc.arrivalTime,
              duration: flightDoc.duration,
              price: flightDoc.price,
              seatsTotal: flightDoc.seatsTotal ?? flightDoc.seatsAvailable,
              seatsAvailable: flightDoc.seatsAvailable,
              status: flightDoc.status ?? "scheduled",
            }
          : null,
      };
    });

    return successResponse(
      {
        bookings,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Admin bookings fetch karne me error aaya.");
  }
}

// Ye POST handler admin ko kisi bhi active user ke liye flight booking create karne deta hai (seats atomically kam karke aur server par totalPrice calculate karke). Input: JSON { userId, flightId, passengerName, seats }. Output: 201 created booking.
export async function POST(request: NextRequest) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    const parsed = adminCreateBookingSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(getZodErrorMessage(parsed.error), 400);
    }

    const { userId, flightId, passengerName, seats } = parsed.data;

    if (
      !mongoose.Types.ObjectId.isValid(userId) ||
      !mongoose.Types.ObjectId.isValid(flightId)
    ) {
      return errorResponse("Invalid user ID ya flight ID format.", 400);
    }

    await connectDB();

    const targetUser = await UserModel.findById(userId);
    if (!targetUser) {
      return errorResponse("Selected user database me nahi mila.", 404);
    }

    if (targetUser.isBlocked) {
      return errorResponse(
        "Blocked user ke naam se booking nahi ki ja sakti.",
        400
      );
    }

    // Atomic seat decrement + cancelled flight guard
    const updatedFlight = await FlightModel.findOneAndUpdate(
      {
        _id: flightId,
        status: { $ne: "cancelled" },
        seatsAvailable: { $gte: seats },
      },
      { $inc: { seatsAvailable: -seats } },
      { returnDocument: "after" }
    );

    if (!updatedFlight) {
      const existingFlight = await FlightModel.findById(flightId);
      if (!existingFlight) {
        return errorResponse("Flight nahi mili.", 404);
      }
      if (existingFlight.status === "cancelled") {
        return errorResponse("Cancelled flight par booking nahi ho sakti.", 400);
      }
      return errorResponse(
        `Sirf ${existingFlight.seatsAvailable} seats available hain.`,
        400
      );
    }

    const totalPrice = updatedFlight.price * seats;

    try {
      const newBooking = await BookingModel.create({
        userId: targetUser._id,
        flightId: updatedFlight._id,
        passengerName,
        seats,
        totalPrice,
        bookingCode: generateBookingCode(),
        status: "confirmed",
      });

      return successResponse(
        {
          booking: {
            id: newBooking._id.toString(),
            userId: targetUser._id.toString(),
            flightId: updatedFlight._id.toString(),
            passengerName: newBooking.passengerName,
            seats: newBooking.seats,
            totalPrice: newBooking.totalPrice,
            bookingCode: newBooking.bookingCode,
            status: newBooking.status,
            createdAt: newBooking.createdAt.toISOString(),
            user: {
              id: targetUser._id.toString(),
              name: targetUser.name,
              email: targetUser.email,
            },
            flight: {
              id: updatedFlight._id.toString(),
              airline: updatedFlight.airline,
              airlineCode: updatedFlight.airlineCode,
              flightNumber: updatedFlight.flightNumber,
              from: updatedFlight.from,
              fromCode: updatedFlight.fromCode,
              to: updatedFlight.to,
              toCode: updatedFlight.toCode,
              date: updatedFlight.date,
              departureTime: updatedFlight.departureTime,
              arrivalTime: updatedFlight.arrivalTime,
              duration: updatedFlight.duration,
              price: updatedFlight.price,
              seatsTotal:
                updatedFlight.seatsTotal ?? updatedFlight.seatsAvailable,
              seatsAvailable: updatedFlight.seatsAvailable,
              status: updatedFlight.status ?? "scheduled",
            },
          },
        },
        201
      );
    } catch (createError) {
      await FlightModel.findByIdAndUpdate(updatedFlight._id, {
        $inc: { seatsAvailable: seats },
      });
      throw createError;
    }
  } catch (error) {
    return handleServerError(error, "Admin booking create karne me error aaya.");
  }
}
