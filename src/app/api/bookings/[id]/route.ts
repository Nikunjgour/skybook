import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import BookingModel, { cancelBookingAndRestoreSeats } from "@/models/Booking";
import { requireActiveUser } from "@/lib/auth";
import {
  getBookedSeatsCount,
  isPopulatedFlight,
  serializeFlight,
} from "@/lib/flight-availability";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Ticket aur booking status hamesha fresh lane ke liye dynamic force karte hain
export const dynamic = "force-dynamic";

interface BookingRouteContext {
  params: Promise<{ id: string }>;
}

// Ye GET handler kisi ek booking ki detail (travelDate aur populated flight ke saath) sirf booking owner ko return karta hai. Input: route param id aur auth cookie. Output: 200 booking object ya 401/403/404 error.
export async function GET(
  _request: NextRequest,
  context: BookingRouteContext
) {
  try {
    const guard = await requireActiveUser("Please sign in to view booking details.");
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid booking ID format.", 400);
    }

    await connectDB();

    const booking = await BookingModel.findById(id).populate("flightId");
    if (!booking) {
      return errorResponse("Booking not found.", 404);
    }

    if (!booking.userId || booking.userId.toString() !== guard.user._id.toString()) {
      return errorResponse("You are not authorized to view this booking.", 403);
    }

    const populated = isPopulatedFlight(booking.flightId)
      ? booking.flightId
      : null;

    const travelDate = booking.travelDate || populated?.date || "";
    let seatsAvailableForDate = 0;
    if (populated && travelDate) {
      const total = Math.max(
        1,
        populated.seatsTotal ?? populated.seatsAvailable ?? 60
      );
      const booked = await getBookedSeatsCount(populated._id, travelDate);
      seatsAvailableForDate = Math.max(0, total - booked);
    }

    return successResponse(
      {
        booking: {
          id: booking._id.toString(),
          userId: booking.userId ? booking.userId.toString() : "",
          flightId: populated
            ? populated._id.toString()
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
          flight: populated
            ? serializeFlight(populated, {
                displayDate: travelDate,
                seatsAvailable: seatsAvailableForDate,
              })
            : null,
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Failed to load booking details.");
  }
}

// Ye PATCH handler shared cancelBookingAndRestoreSeats helper se user ki apni confirmed booking cancel karta hai. Input: route param id aur auth cookie. Output: 200 updated booking ya 400/401/403/404 error.
export async function PATCH(
  _request: NextRequest,
  context: BookingRouteContext
) {
  try {
    const guard = await requireActiveUser("Please sign in to cancel your booking.");
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    await connectDB();

    const result = await cancelBookingAndRestoreSeats(
      id,
      guard.user._id.toString()
    );
    if (!result.ok || !result.booking) {
      return errorResponse(
        result.error ?? "Unable to cancel this booking.",
        result.status
      );
    }

    const cancelledBooking = result.booking;

    return successResponse(
      {
        booking: {
          id: cancelledBooking._id.toString(),
          userId: cancelledBooking.userId.toString(),
          flightId: cancelledBooking.flightId.toString(),
          passengerName: cancelledBooking.passengerName,
          travelDate: cancelledBooking.travelDate,
          seats: cancelledBooking.seats,
          totalPrice: cancelledBooking.totalPrice,
          bookingCode: cancelledBooking.bookingCode,
          status: cancelledBooking.status,
          createdAt: cancelledBooking.createdAt.toISOString(),
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Failed to cancel booking.");
  }
}
