import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import FlightModel from "@/models/Flight";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

interface FlightRouteContext {
  params: Promise<{ id: string }>;
}

// Ye GET handler ID ke basis par ek single flight ki poori detail return karta hai. Input: route param id. Output: 200 flight object ya 400/404 error.
export async function GET(
  _request: NextRequest,
  context: FlightRouteContext
) {
  try {
    const { id } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid flight ID format.", 400);
    }

    await connectDB();

    const flight = await FlightModel.findById(id);
    if (!flight) {
      return errorResponse("Flight nahi mili.", 404);
    }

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
          date: flight.date,
          departureTime: flight.departureTime,
          arrivalTime: flight.arrivalTime,
          duration: flight.duration,
          price: flight.price,
          seatsAvailable: flight.seatsAvailable,
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Flight detail fetch karne me error aaya.");
  }
}
