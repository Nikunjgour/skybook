import FlightModel, { type IFlight } from "@/models/Flight";
import type { AiExtractedIntent, Flight } from "@/types";
import {
  flightRunsOnDate,
  getBookedSeatsCount,
  getBookedSeatsMapForDate,
  getNextDates,
  serializeFlight,
} from "@/lib/flight-availability";
import { escapeRegex, getTodayDateString } from "@/lib/utils";

export interface FlightLookupResult {
  hasExactMatches: boolean;
  flights: Flight[];
  alternativeSources: Array<"other_dates" | "from_city" | "to_city">;
}

const MAX_AI_FLIGHTS = 5;

// Ye helper database me maujood scheduled flights ki unique origin aur destination cities ki list return karta hai taaki Step 1 me Gemini aliases map kar sake. Input: koi nahi. Output: sorted cities array.
export async function getAvailableDatabaseCities(): Promise<string[]> {
  const flights = await FlightModel.find(
    { status: { $ne: "cancelled" } },
    { from: 1, to: 1 }
  ).lean();

  const citySet = new Set<string>();
  for (const flight of flights) {
    if (flight.from) citySet.add(flight.from);
    if (flight.to) citySet.add(flight.to);
  }

  return Array.from(citySet).sort();
}

// Ye helper MongoDB city/code query conditions banata hai regex escape ke saath taaki NoSQL injection na ho. Input: optional from, to, maxPrice. Output: Mongoose filter object.
function buildCityPriceQuery(params: {
  from?: string | null;
  to?: string | null;
  maxPrice?: number | null;
}): Record<string, unknown> {
  const conditions: Array<Record<string, unknown>> = [
    { status: { $ne: "cancelled" } },
  ];

  if (params.from) {
    const fromRegex = new RegExp(escapeRegex(params.from), "i");
    conditions.push({
      $or: [{ from: fromRegex }, { fromCode: fromRegex }],
    });
  }

  if (params.to) {
    const toRegex = new RegExp(escapeRegex(params.to), "i");
    conditions.push({
      $or: [{ to: toRegex }, { toCode: toRegex }],
    });
  }

  if (params.maxPrice && params.maxPrice > 0) {
    conditions.push({ price: { $lte: params.maxPrice } });
  }

  return { $and: conditions };
}

// Ye helper candidate flights ko specific targetDate ya next upcoming operating date par available seats ke saath serialize aur price-sort karta hai. Input: candidate docs, optional targetDate, todayStr. Output: Flight array (available seats > 0).
async function resolveBookableFlights(
  candidates: IFlight[],
  targetDate: string | null,
  todayStr: string
): Promise<Flight[]> {
  if (candidates.length === 0) {
    return [];
  }

  if (targetDate) {
    if (targetDate < todayStr) {
      return [];
    }

    const matching = candidates.filter((flight) =>
      flightRunsOnDate(flight, targetDate)
    );
    if (matching.length === 0) {
      return [];
    }

    const bookedMap = await getBookedSeatsMapForDate(
      matching.map((f) => f._id),
      targetDate
    );

    const results: Flight[] = [];
    for (const flight of matching) {
      const total = Math.max(
        1,
        flight.seatsTotal ?? flight.seatsAvailable ?? 60
      );
      const booked = bookedMap.get(flight._id.toString()) ?? 0;
      const seatsAvailable = Math.max(0, total - booked);
      if (seatsAvailable > 0) {
        results.push(
          serializeFlight(flight, { displayDate: targetDate, seatsAvailable })
        );
      }
    }

    return results.sort(
      (a, b) => a.price - b.price || a.departureTime.localeCompare(b.departureTime)
    );
  }

  const upcomingCandidates = candidates.filter((flight) => {
    if (flight.scheduleType === "special") {
      return Boolean(flight.date && flight.date >= todayStr);
    }
    return Array.isArray(flight.operatingDays) && flight.operatingDays.length > 0;
  });

  const resolved = await Promise.all(
    upcomingCandidates.map(async (flight) => {
      const total = Math.max(
        1,
        flight.seatsTotal ?? flight.seatsAvailable ?? 60
      );
      const nextDates = getNextDates(flight, 1, todayStr);
      const refDate = nextDates[0] ?? flight.date ?? todayStr;
      if (!refDate || !flightRunsOnDate(flight, refDate)) {
        return null;
      }
      const booked = await getBookedSeatsCount(flight._id, refDate);
      const seatsAvailable = Math.max(0, total - booked);
      if (seatsAvailable <= 0) {
        return null;
      }
      return serializeFlight(flight, { displayDate: refDate, seatsAvailable });
    })
  );

  return resolved
    .filter((item): item is Flight => item !== null)
    .sort(
      (a, b) => a.price - b.price || a.departureTime.localeCompare(b.departureTime)
    );
}

// Ye main lookup function extracted AI intent se exact flights ya na milne par 3-step DB alternatives (other dates, from-city flights, to-city flights) max 5 tak nikalta hai. Input: AiExtractedIntent. Output: FlightLookupResult.
export async function lookupFlightsForAiIntent(
  intent: AiExtractedIntent
): Promise<FlightLookupResult> {
  const todayStr = getTodayDateString();
  const hasAnyFilter = Boolean(
    intent.from || intent.to || intent.date || intent.maxPrice
  );

  const exactQuery = buildCityPriceQuery({
    from: intent.from,
    to: intent.to,
    maxPrice: intent.maxPrice,
  });

  const exactCandidates = await FlightModel.find(exactQuery)
    .sort({ price: 1, departureTime: 1 })
    .limit(40);

  const exactFlights = await resolveBookableFlights(
    exactCandidates,
    intent.date,
    todayStr
  );

  if (exactFlights.length > 0) {
    return {
      hasExactMatches: true,
      flights: exactFlights.slice(0, MAX_AI_FLIGHTS),
      alternativeSources: [],
    };
  }

  if (!hasAnyFilter) {
    return {
      hasExactMatches: false,
      flights: [],
      alternativeSources: [],
    };
  }

  // Exact match na milne par alternatives collect karte hain bina duplicate flights ke
  const seenKeys = new Set<string>();
  const alternatives: Flight[] = [];
  const alternativeSources: Array<"other_dates" | "from_city" | "to_city"> = [];

  const pushUnique = (items: Flight[]): boolean => {
    let added = false;
    for (const item of items) {
      if (alternatives.length >= MAX_AI_FLIGHTS) break;
      const key = `${item.id}:${item.displayDate ?? ""}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        alternatives.push(item);
        added = true;
      }
    }
    return added;
  };

  // (a) Same route par aane wali dusri operating dates check karte hain
  if (intent.from || intent.to) {
    const routeOnlyQuery = buildCityPriceQuery({
      from: intent.from,
      to: intent.to,
    });
    const routeDocs = await FlightModel.find(routeOnlyQuery)
      .sort({ price: 1, departureTime: 1 })
      .limit(20);

    const otherDateFlights: Flight[] = [];
    for (const doc of routeDocs) {
      const candidateDates = getNextDates(doc, 3, todayStr).filter(
        (d) => d !== intent.date
      );
      for (const candidateDate of candidateDates) {
        const total = Math.max(1, doc.seatsTotal ?? doc.seatsAvailable ?? 60);
        const booked = await getBookedSeatsCount(doc._id, candidateDate);
        const avail = Math.max(0, total - booked);
        if (avail > 0) {
          otherDateFlights.push(
            serializeFlight(doc, {
              displayDate: candidateDate,
              seatsAvailable: avail,
            })
          );
          break;
        }
      }
    }
    otherDateFlights.sort((a, b) => a.price - b.price);
    if (pushUnique(otherDateFlights)) {
      alternativeSources.push("other_dates");
    }
  }

  // (b) Agar from city di ho to wahan se jaane wali dusri flights nikalte hain
  if (alternatives.length < MAX_AI_FLIGHTS && intent.from) {
    const fromDocs = await FlightModel.find(
      buildCityPriceQuery({ from: intent.from })
    )
      .sort({ price: 1, departureTime: 1 })
      .limit(15);
    const fromFlights = await resolveBookableFlights(fromDocs, null, todayStr);
    if (pushUnique(fromFlights)) {
      alternativeSources.push("from_city");
    }
  }

  // (c) Agar to city di ho to wahan aane wali dusri flights nikalte hain
  if (alternatives.length < MAX_AI_FLIGHTS && intent.to) {
    const toDocs = await FlightModel.find(buildCityPriceQuery({ to: intent.to }))
      .sort({ price: 1, departureTime: 1 })
      .limit(15);
    const toFlights = await resolveBookableFlights(toDocs, null, todayStr);
    if (pushUnique(toFlights)) {
      alternativeSources.push("to_city");
    }
  }

  return {
    hasExactMatches: false,
    flights: alternatives.slice(0, MAX_AI_FLIGHTS),
    alternativeSources,
  };
}
