import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import BookingModel, { cancelBookingAndRestoreSeats } from "@/models/Booking";
import { type IFlight } from "@/models/Flight";
import { getCurrentUser } from "@/lib/auth";
import { getBookedSeatsCount } from "@/lib/flight-availability";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

interface BookingRouteContext {
  params: Promise<{ id: string }>;
}

// Ye helper check karta hai ki populated flightId object IFlight fields rakhta hai ya nahi. Input: unknown value. Output: boolean type predicate.
function isPopulatedFlight(value: unknown): value is IFlight {
  return (
    typeof value === "object" &&
    value !== null &&
    "airline" in value &&
    "flightNumber" in value
  );
}

// Ye GET handler kisi ek booking ki detail (travelDate aur populated flight ke saath) sirf booking owner ko return karta hai. Input: route param id aur auth cookie. Output: 200 booking object ya 401/403/404 error.
export async function GET(
  _request: NextRequest,
  context: BookingRouteContext
) {
  try {
    const authUser = await getCurrentUser();
    if (!authUser) {
      return errorResponse("Booking dekhne ke liye login zaruri hai.", 401);
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid booking ID format.", 400);
    }

    await connectDB();

    const booking = await BookingModel.findById(id).populate("flightId");
    if (!booking) {
      return errorResponse("Booking nahi mili.", 404);
    }

    if (booking.userId.toString() !== authUser.userId) {
      return errorResponse("Aap kisi aur ki booking nahi dekh sakte.", 403);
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
            ? {
                id: populated._id.toString(),
                airline: populated.airline,
                airlineCode: populated.airlineCode,
                flightNumber: populated.flightNumber,
                from: populated.from,
                fromCode: populated.fromCode,
                to: populated.to,
                toCode: populated.toCode,
                scheduleType: populated.scheduleType ?? "special",
                operatingDays: populated.operatingDays ?? [],
                date:
                  populated.scheduleType === "special"
                    ? (populated.date ?? null)
                    : null,
                displayDate: travelDate,
                departureTime: populated.departureTime,
                arrivalTime: populated.arrivalTime,
                duration: populated.duration,
                price: populated.price,
                seatsTotal:
                  populated.seatsTotal ?? populated.seatsAvailable ?? 60,
                seatsAvailable: seatsAvailableForDate,
                status: populated.status ?? "scheduled",
              }
            : null,
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Booking detail fetch karne me error aaya.");
  }
}

// Ye PATCH handler shared cancelBookingAndRestoreSeats helper se user ki apni confirmed booking cancel karta hai. Input: route param id aur auth cookie. Output: 200 updated booking ya 400/401/403/404 error.
export async function PATCH(
  _request: NextRequest,
  context: BookingRouteContext
) {
  try {
    const authUser = await getCurrentUser();
    if (!authUser) {
      return errorResponse("Booking cancel karne ke liye login zaruri hai.", 401);
    }

    const { id } = await context.params;
    await connectDB();

    const result = await cancelBookingAndRestoreSeats(id, authUser.userId);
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
    return handleServerError(error, "Booking cancel karne me error aaya.");
  }
}
