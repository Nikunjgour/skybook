import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import FlightModel from "@/models/Flight";
import { flightSearchSchema, getZodErrorMessage } from "@/lib/validations";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Ye helper regex special characters ko escape karta hai taaki safe case-insensitive search ho sake. Input: string. Output: escaped regex string.
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Ye GET handler query params (from, to, date, airline, minPrice, maxPrice) ke hisaab se active scheduled flights filter karke return karta hai. Input: NextRequest URL searchParams. Output: 200 matching flights list.
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;

    // Khali query strings ko undefined me convert karte hain taaki optional Zod validation clean rahe
    const rawParams = {
      from: searchParams.get("from")?.trim() || undefined,
      to: searchParams.get("to")?.trim() || undefined,
      date: searchParams.get("date")?.trim() || undefined,
      airline: searchParams.get("airline")?.trim() || undefined,
      minPrice: searchParams.get("minPrice")?.trim() || undefined,
      maxPrice: searchParams.get("maxPrice")?.trim() || undefined,
    };

    const parsed = flightSearchSchema.safeParse(rawParams);
    if (!parsed.success) {
      return errorResponse(getZodErrorMessage(parsed.error), 400);
    }

    const { from, to, date, airline, minPrice, maxPrice } = parsed.data;

    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      return errorResponse("minPrice, maxPrice se zyada nahi ho sakta.", 400);
    }

    await connectDB();

    // Cancelled flights ko user search results me nahi dikhate
    const filterConditions: Array<Record<string, unknown>> = [
      { status: { $ne: "cancelled" } },
    ];

    if (from) {
      const fromRegex = new RegExp(escapeRegex(from), "i");
      filterConditions.push({
        $or: [{ from: fromRegex }, { fromCode: fromRegex }],
      });
    }

    if (to) {
      const toRegex = new RegExp(escapeRegex(to), "i");
      filterConditions.push({
        $or: [{ to: toRegex }, { toCode: toRegex }],
      });
    }

    if (date) {
      filterConditions.push({ date });
    }

    if (airline) {
      const airlineRegex = new RegExp(escapeRegex(airline), "i");
      filterConditions.push({ airline: airlineRegex });
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (minPrice !== undefined) priceFilter.$gte = minPrice;
      if (maxPrice !== undefined) priceFilter.$lte = maxPrice;
      filterConditions.push({ price: priceFilter });
    }

    const mongoQuery = { $and: filterConditions };

    const flights = await FlightModel.find(mongoQuery).sort({
      date: 1,
      departureTime: 1,
      price: 1,
    });

    const formattedFlights = flights.map((flight) => ({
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
      seatsTotal: flight.seatsTotal ?? flight.seatsAvailable,
      seatsAvailable: flight.seatsAvailable,
      status: flight.status ?? "scheduled",
    }));

    return successResponse({ flights: formattedFlights }, 200);
  } catch (error) {
    return handleServerError(error, "Flights fetch karne me error aaya.");
  }
}
