import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { aiChatRequestSchema, getZodErrorMessage } from "@/lib/validations";
import { checkAiRateLimit, extractClientIp } from "@/lib/ai/rate-limit";
import {
  getAvailableDatabaseCities,
  lookupFlightsForAiIntent,
} from "@/lib/ai/flight-lookup";
import {
  extractFlightIntent,
  generateFlightSummaryReply,
  generateGeneralTravelReply,
  isGeminiConfigured,
} from "@/lib/ai/gemini";
import { getTodayDateString } from "@/lib/utils";
import { errorResponse, successResponse } from "@/lib/api-response";
import type { AiChatResponsePayload } from "@/types";

// AI chat hamesha live flight availability aur current date par chale isliye dynamic force karte hain
export const dynamic = "force-dynamic";

const AI_FALLBACK_REPLY =
  "The assistant is unavailable right now. You can still search flights from the search form.";

// Ye POST handler rate-limit, Zod validation aur 2-step Gemini intent + grounded lookup ke saath English me AI travel reply aur flight cards return karta hai. Input: JSON { message, history }. Output: 200 { reply, flights } ya 400/429 error.
export async function POST(request: Request) {
  try {
    const clientIp = extractClientIp(request);
    const rateLimit = checkAiRateLimit(clientIp);
    if (!rateLimit.allowed) {
      const response = errorResponse(
        "Too many requests. Please wait a minute and try again.",
        429
      );
      response.headers.set("Retry-After", String(rateLimit.retryAfterSeconds));
      return response;
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    const parsed = aiChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(getZodErrorMessage(parsed.error), 400);
    }

    const { message, history } = parsed.data;

    if (!isGeminiConfigured()) {
      const fallback: AiChatResponsePayload = {
        reply: AI_FALLBACK_REPLY,
        flights: [],
      };
      return successResponse(fallback, 200);
    }

    const todayDate = getTodayDateString();
    await connectDB();
    const availableCities = await getAvailableDatabaseCities();

    try {
      // Step 1: Gemini se structured JSON intent aur filters nikalte hain
      const extracted = await extractFlightIntent(
        message,
        history,
        todayDate,
        availableCities
      );

      // Step 2A: Flight search intent hone par existing DB helpers se flights aur alternatives nikalte hain
      if (extracted.intent === "flight_search") {
        const lookup = await lookupFlightsForAiIntent(extracted);
        const reply = await generateFlightSummaryReply(
          message,
          history,
          todayDate,
          lookup
        );
        const payload: AiChatResponsePayload = {
          reply,
          flights: lookup.flights,
        };
        return successResponse(payload, 200);
      }

      // Step 2B: General travel ya SkyBook FAQ sawal par seedha English jawab lete hain
      const reply = await generateGeneralTravelReply(
        message,
        history,
        todayDate
      );
      const payload: AiChatResponsePayload = {
        reply,
        flights: [],
      };
      return successResponse(payload, 200);
    } catch (geminiError) {
      // Gemini timeout, quota ya network error par app crash ki jagah safe 200 fallback dete hain
      const errMessage =
        geminiError instanceof Error
          ? geminiError.message
          : "Unknown Gemini error";
      console.error("[SkyBook AI Chat Fallback]:", errMessage);

      const fallback: AiChatResponsePayload = {
        reply: AI_FALLBACK_REPLY,
        flights: [],
      };
      return successResponse(fallback, 200);
    }
  } catch (error) {
    const errMessage =
      error instanceof Error ? error.message : "Unknown AI route error";
    console.error("[SkyBook AI Route Error]:", errMessage);

    return NextResponse.json(
      {
        success: true,
        data: {
          reply: AI_FALLBACK_REPLY,
          flights: [],
        },
      },
      { status: 200 }
    );
  }
}
