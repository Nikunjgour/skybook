import { connectDB } from "@/lib/db";
import BookingModel from "@/models/Booking";
import { type IFlight } from "@/models/Flight";
import { getCurrentUser } from "@/lib/auth";
import { createDateBookingSafely } from "@/lib/flight-availability";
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

// Ye GET handler sirf logged-in user ki apni bookings list (travelDate ke saath) return karta hai. Input: auth cookie. Output: 200 user bookings array ya 401 Unauthorized.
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
        travelDate: booking.travelDate || populated?.date || "",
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
              displayDate: booking.travelDate || populated.date || null,
              departureTime: populated.departureTime,
              arrivalTime: populated.arrivalTime,
              duration: populated.duration,
              price: populated.price,
              seatsTotal:
                populated.seatsTotal ?? populated.seatsAvailable ?? 60,
              seatsAvailable: populated.seatsAvailable ?? 0,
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

// Ye POST handler logged-in user ke liye travelDate ke basis par seat availability verify karke server-priced booking banata hai. Input: JSON { flightId, passengerName, travelDate, seats }. Output: 201 created booking.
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

    const { flightId, passengerName, travelDate, seats } = parsed.data;

    await connectDB();

    const result = await createDateBookingSafely({
      userId: authUser.userId,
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
          userId: newBooking.userId.toString(),
          flightId: newBooking.flightId.toString(),
          passengerName: newBooking.passengerName,
          travelDate: newBooking.travelDate,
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
            scheduleType: updatedFlight.scheduleType ?? "special",
            operatingDays: updatedFlight.operatingDays ?? [],
            date:
              updatedFlight.scheduleType === "special"
                ? (updatedFlight.date ?? null)
                : null,
            displayDate: newBooking.travelDate,
            departureTime: updatedFlight.departureTime,
            arrivalTime: updatedFlight.arrivalTime,
            duration: updatedFlight.duration,
            price: updatedFlight.price,
            seatsTotal:
              updatedFlight.seatsTotal ?? updatedFlight.seatsAvailable ?? 60,
            seatsAvailable,
            status: updatedFlight.status ?? "scheduled",
          },
        },
      },
      201
    );
  } catch (error) {
    return handleServerError(error, "Booking create karne me error aaya.");
  }
}
