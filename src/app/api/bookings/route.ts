import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import BookingModel, { generateBookingCode } from "@/models/Booking";
import FlightModel, { type IFlight } from "@/models/Flight";
import { getCurrentUser } from "@/lib/auth";
import { createBookingSchema, getZodErrorMessage } from "@/lib/validations";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Ye helper check karta hai ki populated flightId field ek valid IFlight document hai ya sirf ObjectId. Input: unknown flight value. Output: boolean type predicate.
function isPopulatedFlight(value: unknown): value is IFlight {
  return (
    typeof value === "object" &&
    value !== null &&
    "airline" in value &&
    "flightNumber" in value
  );
}

// Ye GET handler sirf logged-in user ki apni bookings list return karta hai. Input: auth cookie. Output: 200 user bookings array ya 401 Unauthorized.
export async function GET() {
  try {
    const authUser = await getCurrentUser();
    if (!authUser) {
      return errorResponse("Bookings dekhne ke liye login zaruri hai.", 401);
    }

    await connectDB();

    const bookings = await BookingModel.find({ userId: authUser.userId })
      .populate("flightId")
      .sort({ createdAt: -1 });

    const formattedBookings = bookings.map((booking) => {
      const populated = isPopulatedFlight(booking.flightId)
        ? booking.flightId
        : null;

      return {
        id: booking._id.toString(),
        userId: booking.userId ? booking.userId.toString() : "",
        flightId: populated
          ? populated._id.toString()
          : booking.flightId
            ? booking.flightId.toString()
            : "",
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
              seatsTotal: populated.seatsTotal ?? populated.seatsAvailable,
              seatsAvailable: populated.seatsAvailable,
              status: populated.status ?? "scheduled",
            }
          : null,
      };
    });

    return successResponse({ bookings: formattedBookings }, 200);
  } catch (error) {
    return handleServerError(error, "Bookings fetch karne me error aaya.");
  }
}

// Ye POST handler logged-in user ke liye nayi flight booking banata hai, seats atomically kam karta hai aur server par totalPrice calculate karta hai. Input: JSON { flightId, passengerName, seats }. Output: 201 created booking.
export async function POST(request: Request) {
  try {
    const authUser = await getCurrentUser();
    if (!authUser) {
      return errorResponse("Ticket book karne ke liye login zaruri hai.", 401);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(getZodErrorMessage(parsed.error), 400);
    }

    const { flightId, passengerName, seats } = parsed.data;

    if (!mongoose.Types.ObjectId.isValid(flightId)) {
      return errorResponse("Invalid flight ID format.", 400);
    }

    await connectDB();

    // Atomic update se race condition ke bina check karte hain ki flight scheduled hai aur enough seats hain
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
        return errorResponse("Ye flight cancel ho chuki hai.", 400);
      }
      return errorResponse(
        `Sirf ${existingFlight.seatsAvailable} seats available hain.`,
        400
      );
    }

    // Security ke liye totalPrice hamesha server par flight.price * seats se calculate karte hain
    const totalPrice = updatedFlight.price * seats;

    try {
      const newBooking = await BookingModel.create({
        userId: authUser.userId,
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
            userId: newBooking.userId.toString(),
            flightId: newBooking.flightId.toString(),
            passengerName: newBooking.passengerName,
            seats: newBooking.seats,
            totalPrice: newBooking.totalPrice,
            bookingCode: newBooking.bookingCode,
            status: newBooking.status,
            createdAt: newBooking.createdAt.toISOString(),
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
      // Agar booking save hone me error aaye to flight ki seats wapas restore karte hain
      await FlightModel.findByIdAndUpdate(updatedFlight._id, {
        $inc: { seatsAvailable: seats },
      });
      throw createError;
    }
  } catch (error) {
    return handleServerError(error, "Booking create karne me error aaya.");
  }
}
