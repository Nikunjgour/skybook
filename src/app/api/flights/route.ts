import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import FlightModel from "@/models/Flight";
import { flightSearchSchema, getZodErrorMessage } from "@/lib/validations";
import {
  flightRunsOnDate,
  getBookedSeatsCount,
  getBookedSeatsMapForDate,
  getNextDates,
  serializeFlight,
} from "@/lib/flight-availability";
import { escapeRegex, getTodayDateString } from "@/lib/utils";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Har flight search request par live DB seat availability lane ke liye route ko dynamic rakhte hain
export const dynamic = "force-dynamic";

// Ye GET handler from/to/date ke basis par daily aur special flights filter karke har flight ki date-wise seatsAvailable return karta hai. Input: NextRequest URL searchParams. Output: 200 matching flights list.
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;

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
      return errorResponse("Minimum price cannot exceed maximum price.", 400);
    }

    await connectDB();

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

    const allCandidateFlights = await FlightModel.find({
      $and: filterConditions,
    }).sort({
      scheduleType: 1,
      date: 1,
      departureTime: 1,
      price: 1,
    });

    const todayStr = getTodayDateString();

    if (date) {
      const matchingFlights = allCandidateFlights.filter((flight) =>
        flightRunsOnDate(flight, date)
      );
      const bookedMap = await getBookedSeatsMapForDate(
        matchingFlights.map((f) => f._id),
        date
      );

      const formattedFlights = matchingFlights.map((flight) => {
        const id = flight._id.toString();
        const seatsTotal = Math.max(
          1,
          flight.seatsTotal ?? flight.seatsAvailable ?? 60
        );
        const booked = bookedMap.get(id) ?? 0;
        const seatsAvailable = Math.max(0, seatsTotal - booked);

        return serializeFlight(flight, {
          displayDate: date,
          seatsAvailable,
        });
      });

      return successResponse({ flights: formattedFlights }, 200);
    }

    // Agar search me date na di ho to aane wali special flights aur active daily flights dikhate hain
    const upcomingFlights = allCandidateFlights.filter((flight) => {
      if (flight.scheduleType === "special") {
        return Boolean(flight.date && flight.date >= todayStr);
      }
      return Array.isArray(flight.operatingDays) && flight.operatingDays.length > 0;
    });

    const formattedFlights = await Promise.all(
      upcomingFlights.map(async (flight) => {
        const seatsTotal = Math.max(
          1,
          flight.seatsTotal ?? flight.seatsAvailable ?? 60
        );
        const nextDates = getNextDates(flight, 1, todayStr);
        const referenceDate =
          nextDates[0] ?? flight.date ?? todayStr;
        const booked = await getBookedSeatsCount(flight._id, referenceDate);
        const seatsAvailable = Math.max(0, seatsTotal - booked);

        return serializeFlight(flight, {
          displayDate: referenceDate,
          seatsAvailable,
        });
      })
    );

    return successResponse({ flights: formattedFlights }, 200);
  } catch (error) {
    return handleServerError(error, "Failed to fetch flights.");
  }
}
