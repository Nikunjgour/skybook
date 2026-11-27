import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import BookingModel from "@/models/Booking";
import UserModel from "@/models/User";
import {
  createDateBookingSafely,
  isPopulatedFlight,
  isPopulatedUser,
  serializeFlight,
} from "@/lib/flight-availability";
import { escapeRegex } from "@/lib/utils";
import { adminCreateBookingSchema, getZodErrorMessage } from "@/lib/validations";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Admin bookings list hamesha real-time rakhne ke liye dynamic force karte hain
export const dynamic = "force-dynamic";

// Ye GET handler admin ko saari bookings (travelDate ke saath) status, flightId, userId, search aur pagination ke saath return karta hai. Input: query params. Output: 200 bookings + pagination.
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
      const travelDate = booking.travelDate || flightDoc?.date || "";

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
        travelDate,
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
          ? serializeFlight(flightDoc, {
              displayDate: travelDate,
              seatsAvailable: flightDoc.seatsAvailable ?? 0,
            })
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
    return handleServerError(error, "Failed to fetch admin bookings.");
  }
}

// Ye POST handler admin ko kisi active user ke liye specific travelDate par flight booking create karne deta hai. Input: JSON { userId, flightId, passengerName, travelDate, seats }. Output: 201 created booking.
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

    const { userId, flightId, passengerName, travelDate, seats } = parsed.data;

    if (
      !mongoose.Types.ObjectId.isValid(userId) ||
      !mongoose.Types.ObjectId.isValid(flightId)
    ) {
      return errorResponse("Invalid user ID or flight ID format.", 400);
    }

    await connectDB();

    const targetUser = await UserModel.findById(userId);
    if (!targetUser) {
      return errorResponse("Selected user was not found.", 404);
    }

    if (targetUser.isBlocked) {
      return errorResponse(
        "Bookings cannot be created for a blocked user.",
        400
      );
    }

    const result = await createDateBookingSafely({
      userId,
      flightId,
      passengerName,
      travelDate,
      seats,
    });

    if (!result.ok) {
      return errorResponse(result.error, result.status);
    }

    const { booking: newBooking, flight: updatedFlight, seatsAvailable } =
      result;

    return successResponse(
      {
        booking: {
          id: newBooking._id.toString(),
          userId: targetUser._id.toString(),
          flightId: updatedFlight._id.toString(),
          passengerName: newBooking.passengerName,
          travelDate: newBooking.travelDate,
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
          flight: serializeFlight(updatedFlight, {
            displayDate: newBooking.travelDate,
            seatsAvailable,
          }),
        },
      },
      201
    );
  } catch (error) {
    return handleServerError(error, "Failed to create admin booking.");
  }
}
