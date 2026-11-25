import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import BookingModel from "@/models/Booking";
import FlightModel, { type IFlight } from "@/models/Flight";
import { getCurrentUser } from "@/lib/auth";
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

// Ye GET handler kisi ek booking ki detail aur uski flight info sirf booking owner ko return karta hai. Input: route param id aur auth cookie. Output: 200 booking object ya 401/403/404 error.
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

    // Ownership check: har user sirf apni booking hi dekh sake
    if (booking.userId.toString() !== authUser.userId) {
      return errorResponse("Aap kisi aur ki booking nahi dekh sakte.", 403);
    }

    const populated = isPopulatedFlight(booking.flightId)
      ? booking.flightId
      : null;

    return successResponse(
      {
        booking: {
          id: booking._id.toString(),
          userId: booking.userId.toString(),
          flightId: populated
            ? populated._id.toString()
            : booking.flightId.toString(),
          passengerName: booking.passengerName,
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
                date: populated.date,
                departureTime: populated.departureTime,
                arrivalTime: populated.arrivalTime,
                duration: populated.duration,
                price: populated.price,
                seatsAvailable: populated.seatsAvailable,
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

// Ye PATCH handler user ki apni confirmed booking ko cancel karta hai aur flight ki seats wapas add karta hai. Input: route param id aur auth cookie. Output: 200 updated booking ya 400/401/403/404 error.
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
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid booking ID format.", 400);
    }

    await connectDB();

    const existingBooking = await BookingModel.findById(id);
    if (!existingBooking) {
      return errorResponse("Booking nahi mili.", 404);
    }

    // Ownership check: sirf booking ka owner hi cancel kar sake
    if (existingBooking.userId.toString() !== authUser.userId) {
      return errorResponse("Aap sirf apni booking cancel kar sakte hain.", 403);
    }

    if (existingBooking.status === "cancelled") {
      return errorResponse("Ye booking pehle hi cancel ho chuki hai.", 400);
    }

    // Atomic conditional update taaki double-cancel request se seats do baar add na hon
    const cancelledBooking = await BookingModel.findOneAndUpdate(
      { _id: id, userId: authUser.userId, status: "confirmed" },
      { $set: { status: "cancelled" } },
      { returnDocument: "after" }
    );

    if (!cancelledBooking) {
      return errorResponse("Booking cancel nahi ho saki.", 400);
    }

    // Cancel hone par booked seats flight me wapas add karte hain
    await FlightModel.findByIdAndUpdate(cancelledBooking.flightId, {
      $inc: { seatsAvailable: cancelledBooking.seats },
    });

    return successResponse(
      {
        booking: {
          id: cancelledBooking._id.toString(),
          userId: cancelledBooking.userId.toString(),
          flightId: cancelledBooking.flightId.toString(),
          passengerName: cancelledBooking.passengerName,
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
