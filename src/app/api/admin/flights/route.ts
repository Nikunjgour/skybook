import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import FlightModel from "@/models/Flight";
import BookingModel from "@/models/Booking";
import { adminFlightSchema, getZodErrorMessage } from "@/lib/validations";
import { POPULAR_CITIES, calculateDuration } from "@/lib/utils";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

const AIRLINE_CODE_MAP: Record<string, string> = {
  indigo: "6E",
  "air india": "AI",
  vistara: "UK",
  "akasa air": "QP",
  spicejet: "SG",
};

// Ye helper regex special characters escape karta hai safe search queries ke liye. Input: text string. Output: escaped regex string.
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Ye helper city naam se 3-letter airport code derive karta hai agar code na diya gaya ho. Input: city string aur optional code. Output: uppercase airport code string.
function resolveCityCode(city: string, providedCode?: string): string {
  if (providedCode && providedCode.trim()) {
    return providedCode.trim().toUpperCase();
  }
  const matched = POPULAR_CITIES.find(
    (item) => item.city.toLowerCase() === city.trim().toLowerCase()
  );
  if (matched) return matched.code;
  return city.trim().slice(0, 3).toUpperCase();
}

// Ye helper airline naam se 2-letter airline code derive karta hai agar code na diya gaya ho. Input: airline string aur optional code. Output: uppercase airline code string.
function resolveAirlineCode(airline: string, providedCode?: string): string {
  if (providedCode && providedCode.trim()) {
    return providedCode.trim().toUpperCase();
  }
  const mapped = AIRLINE_CODE_MAP[airline.trim().toLowerCase()];
  if (mapped) return mapped;
  return airline.trim().slice(0, 2).toUpperCase();
}

// Ye GET handler admin ke liye saari flights search, status filter, pagination aur booked seats count ke saath return karta hai. Input: search, status, page, limit query params. Output: 200 paginated flights + meta.
export async function GET(request: NextRequest) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { searchParams } = request.nextUrl;
    const search = (searchParams.get("search") ?? "").trim();
    const status = (searchParams.get("status") ?? "all").trim();
    const pageRaw = Number(searchParams.get("page") ?? "1");
    const limitRaw = Number(searchParams.get("limit") ?? "10");

    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(50, Math.floor(limitRaw))
        : 10;

    await connectDB();

    const conditions: Array<Record<string, unknown>> = [];

    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      conditions.push({
        $or: [
          { airline: regex },
          { flightNumber: regex },
          { from: regex },
          { fromCode: regex },
          { to: regex },
          { toCode: regex },
        ],
      });
    }

    if (status === "scheduled" || status === "cancelled") {
      conditions.push({ status });
    }

    const query = conditions.length > 0 ? { $and: conditions } : {};

    const [total, flightsDocs] = await Promise.all([
      FlightModel.countDocuments(query),
      FlightModel.find(query)
        .sort({ date: 1, departureTime: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ]);

    const flightIds = flightsDocs.map((flight) => flight._id);
    const bookedAgg = await BookingModel.aggregate<{
      _id: string;
      bookedSeats: number;
    }>([
      { $match: { flightId: { $in: flightIds }, status: "confirmed" } },
      { $group: { _id: "$flightId", bookedSeats: { $sum: "$seats" } } },
    ]);

    const bookedMap = new Map<string, number>();
    for (const row of bookedAgg) {
      bookedMap.set(String(row._id), row.bookedSeats);
    }

    const flights = flightsDocs.map((flight) => {
      const id = flight._id.toString();
      const bookedSeats = bookedMap.get(id) ?? 0;
      const seatsTotal =
        flight.seatsTotal ?? Math.max(flight.seatsAvailable + bookedSeats, 1);

      return {
        id,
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
        seatsTotal,
        bookedSeats,
        seatsAvailable: flight.seatsAvailable,
        status: flight.status ?? "scheduled",
      };
    });

    return successResponse(
      {
        flights,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Admin flights fetch karne me error aaya.");
  }
}

// Ye POST handler admin ke liye nayi flight Zod validation ke baad database me add karta hai. Input: JSON flight details. Output: 201 created flight.
export async function POST(request: NextRequest) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    const parsed = adminFlightSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(getZodErrorMessage(parsed.error), 400);
    }

    const data = parsed.data;
    const duration = calculateDuration(data.departureTime, data.arrivalTime);
    const airlineCode = resolveAirlineCode(data.airline, data.airlineCode);
    const fromCode = resolveCityCode(data.from, data.fromCode);
    const toCode = resolveCityCode(data.to, data.toCode);

    await connectDB();

    const createdFlight = await FlightModel.create({
      airline: data.airline,
      airlineCode,
      flightNumber: data.flightNumber,
      from: data.from,
      fromCode,
      to: data.to,
      toCode,
      date: data.date,
      departureTime: data.departureTime,
      arrivalTime: data.arrivalTime,
      duration,
      price: data.price,
      seatsTotal: data.seatsTotal,
      seatsAvailable: data.seatsTotal,
      status: data.status ?? "scheduled",
    });

    return successResponse(
      {
        flight: {
          id: createdFlight._id.toString(),
          airline: createdFlight.airline,
          airlineCode: createdFlight.airlineCode,
          flightNumber: createdFlight.flightNumber,
          from: createdFlight.from,
          fromCode: createdFlight.fromCode,
          to: createdFlight.to,
          toCode: createdFlight.toCode,
          date: createdFlight.date,
          departureTime: createdFlight.departureTime,
          arrivalTime: createdFlight.arrivalTime,
          duration: createdFlight.duration,
          price: createdFlight.price,
          seatsTotal: createdFlight.seatsTotal,
          bookedSeats: 0,
          seatsAvailable: createdFlight.seatsAvailable,
          status: createdFlight.status,
        },
      },
      201
    );
  } catch (error) {
    return handleServerError(error, "Flight add karne me error aaya.");
  }
}
