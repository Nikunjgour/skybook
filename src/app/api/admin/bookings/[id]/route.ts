import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { cancelBookingAndRestoreSeats } from "@/models/Booking";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Admin booking cancel route ko dynamic rakhte hain
export const dynamic = "force-dynamic";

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
        result.error ?? "Unable to cancel booking.",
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
    return handleServerError(error, "Failed to cancel admin booking.");
  }
}
