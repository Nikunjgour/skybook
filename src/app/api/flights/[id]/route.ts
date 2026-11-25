import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import FlightModel from "@/models/Flight";
import {
  flightRunsOnDate,
  getAvailableSeats,
  getNextDates,
} from "@/lib/flight-availability";
import { getTodayDateString } from "@/lib/utils";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

interface FlightRouteContext {
  params: Promise<{ id: string }>;
}

// Ye GET handler ID aur optional ?date= param ke basis par flight ki schedule details aur us date ki available seats return karta hai. Input: route param id aur query date. Output: 200 flight object ya 400/404 error.
export async function GET(
  request: NextRequest,
  context: FlightRouteContext
) {
  try {
    const { id } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid flight ID format.", 400);
    }

    const requestedDate = (request.nextUrl.searchParams.get("date") ?? "").trim();
    if (requestedDate && !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
      return errorResponse("Date YYYY-MM-DD format me honi chahiye.", 400);
    }

    await connectDB();

    const flight = await FlightModel.findById(id);
    if (!flight) {
      return errorResponse("Flight nahi mili.", 404);
    }

    const todayStr = getTodayDateString();
    const defaultDate =
      flight.scheduleType === "special"
        ? (flight.date ?? todayStr)
        : (getNextDates(flight, 1, todayStr)[0] ?? todayStr);

    const targetDate = requestedDate || defaultDate;
    const runsOnDate = flightRunsOnDate(flight, targetDate);

    const availability = await getAvailableSeats(id, targetDate);
    const seatsAvailable = runsOnDate ? availability.seatsAvailable : 0;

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
          scheduleType: flight.scheduleType ?? "special",
          operatingDays: flight.operatingDays ?? [],
          date: flight.scheduleType === "special" ? (flight.date ?? null) : null,
          displayDate: targetDate,
          departureTime: flight.departureTime,
          arrivalTime: flight.arrivalTime,
          duration: flight.duration,
          price: flight.price,
          seatsTotal: availability.seatsTotal,
          seatsAvailable,
          status: flight.status ?? "scheduled",
        },
        runsOnSelectedDate: runsOnDate,
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Flight detail fetch karne me error aaya.");
  }
}
