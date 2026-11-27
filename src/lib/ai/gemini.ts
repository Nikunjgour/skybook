import { GoogleGenAI, Type, type Content, type Schema } from "@google/genai";
import type { AiChatHistoryItem, AiExtractedIntent } from "@/types";
import { aiIntentSchema } from "@/lib/validations";
import type { FlightLookupResult } from "@/lib/ai/flight-lookup";
import {
  buildFlightAnswerSystemPrompt,
  buildGeneralAnswerSystemPrompt,
  buildIntentSystemPrompt,
} from "@/lib/ai/prompts";

const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const GEMINI_TIMEOUT_MS = 15_000;

const DEFAULT_GENERAL_INTENT: AiExtractedIntent = {
  intent: "general",
  from: null,
  to: null,
  date: null,
  maxPrice: null,
};

const INTENT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    intent: {
      type: Type.STRING,
      enum: ["flight_search", "general"],
    },
    from: {
      type: Type.STRING,
      nullable: true,
    },
    to: {
      type: Type.STRING,
      nullable: true,
    },
    date: {
      type: Type.STRING,
      nullable: true,
    },
    maxPrice: {
      type: Type.NUMBER,
      nullable: true,
    },
  },
  required: ["intent", "from", "to", "date", "maxPrice"],
};

// Ye helper check karta hai ki server environment me GEMINI_API_KEY configured hai ya nahi. Input: koi nahi. Output: boolean.
export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

// Ye helper GEMINI_MODEL env string (chahe display name ho jaise "Gemini 3.5 Flash-Lite") ko valid lowercase Gemini API model ID me normalize karta hai. Input: optional raw model string. Output: valid model ID string.
function resolveGeminiModel(rawModel?: string): string {
  const cleaned = rawModel?.trim();
  if (!cleaned) {
    return DEFAULT_GEMINI_MODEL;
  }
  return cleaned
    .toLowerCase()
    .replace(/^models\//, "")
    .replace(/\s+/g, "-");
}

// Ye helper environment se GEMINI_API_KEY aur normalized GEMINI_MODEL ke saath GoogleGenAI client banata hai. Input: koi nahi. Output: { ai, model }.
function getGeminiClient(): { ai: GoogleGenAI; model: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const model = resolveGeminiModel(process.env.GEMINI_MODEL);
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: GEMINI_TIMEOUT_MS },
  });

  return { ai, model };
}

// Ye helper frontend chat history aur current message ko Gemini Content array me format karta hai. Input: history items aur current user text. Output: Content[].
function buildContentsWithHistory(
  history: AiChatHistoryItem[],
  currentUserPrompt: string
): Content[] {
  const recent = history.slice(-6);
  const contents: Content[] = recent.map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.text }],
  }));

  contents.push({
    role: "user",
    parts: [{ text: currentUserPrompt }],
  });

  return contents;
}

// Ye Step 1 helper Gemini JSON mode se user message ka intent (flight_search ya general) aur search filters extract karta hai; invalid JSON par safely "general" maan leta hai. Input: message, history, todayDate, cities. Output: AiExtractedIntent.
export async function extractFlightIntent(
  message: string,
  history: AiChatHistoryItem[],
  todayDate: string,
  availableCities: string[]
): Promise<AiExtractedIntent> {
  const { ai, model } = getGeminiClient();

  const response = await ai.models.generateContent({
    model,
    contents: buildContentsWithHistory(history, message),
    config: {
      systemInstruction: buildIntentSystemPrompt(todayDate, availableCities),
      responseMimeType: "application/json",
      responseSchema: INTENT_RESPONSE_SCHEMA,
      temperature: 0.1,
      abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    },
  });

  const rawText = response.text?.trim() ?? "";
  if (!rawText) {
    return DEFAULT_GENERAL_INTENT;
  }

  try {
    const parsedJson: unknown = JSON.parse(rawText);
    const validated = aiIntentSchema.safeParse(parsedJson);
    if (!validated.success) {
      return DEFAULT_GENERAL_INTENT;
    }
    return validated.data;
  } catch {
    return DEFAULT_GENERAL_INTENT;
  }
}

// Ye Step 2 helper database se mili flights aur alternatives ke ground-truth data par Gemini se 2-3 line ka English jawab banata hai. Input: message, history, todayDate, lookupResult. Output: English summary reply string.
export async function generateFlightSummaryReply(
  message: string,
  history: AiChatHistoryItem[],
  todayDate: string,
  lookupResult: FlightLookupResult
): Promise<string> {
  const { ai, model } = getGeminiClient();

  const compactFlights = lookupResult.flights.map((f) => ({
    airline: f.airline,
    flightNumber: f.flightNumber,
    from: `${f.from} (${f.fromCode})`,
    to: `${f.to} (${f.toCode})`,
    travelDate: f.displayDate ?? f.date ?? null,
    departureTime: f.departureTime,
    arrivalTime: f.arrivalTime,
    duration: f.duration,
    priceINR: f.price,
    seatsAvailable: f.seatsAvailable,
    scheduleType: f.scheduleType,
  }));

  const groundedPrompt = [
    `User query: ${JSON.stringify(message)}`,
    `Exact match found: ${lookupResult.hasExactMatches}`,
    `Alternative sources used: ${JSON.stringify(lookupResult.alternativeSources)}`,
    `Database flights JSON: ${JSON.stringify(compactFlights)}`,
  ].join("\n");

  const response = await ai.models.generateContent({
    model,
    contents: buildContentsWithHistory(history, groundedPrompt),
    config: {
      systemInstruction: buildFlightAnswerSystemPrompt(
        todayDate,
        lookupResult.hasExactMatches
      ),
      temperature: 0.3,
      abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error("Empty response from Gemini flight summary.");
  }
  return text;
}

// Ye Step 2 helper general travel ya SkyBook FAQ sawalon ka short English jawab Gemini se generate karta hai. Input: message, history, todayDate. Output: English reply string.
export async function generateGeneralTravelReply(
  message: string,
  history: AiChatHistoryItem[],
  todayDate: string
): Promise<string> {
  const { ai, model } = getGeminiClient();

  const response = await ai.models.generateContent({
    model,
    contents: buildContentsWithHistory(history, message),
    config: {
      systemInstruction: buildGeneralAnswerSystemPrompt(todayDate),
      temperature: 0.4,
      abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error("Empty response from Gemini general answer.");
  }
  return text;
}
