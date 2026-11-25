import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { cancelBookingAndRestoreSeats } from "@/models/Booking";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

interface AdminBookingRouteContext {
  params: Promise<{ id: string }>;
}

// Ye PATCH handler shared cancelBookingAndRestoreSeats helper reuse karke kisi bhi user ki booking cancel karta hai. Input: route param id. Output: 200 updated booking.
export async function PATCH(
  _request: NextRequest,
  context: AdminBookingRouteContext
) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    await connectDB();

    const result = await cancelBookingAndRestoreSeats(id);
    if (!result.ok || !result.booking) {
      return errorResponse(
        result.error ?? "Booking cancel nahi ho saki.",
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
    return handleServerError(error, "Admin booking cancel karne me error aaya.");
  }
}
