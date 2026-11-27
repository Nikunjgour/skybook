import { z } from "zod";
import { getTodayDateString, timeToMinutes } from "@/lib/utils";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Ye Zod schema user signup request body (name, email, password) validate karta hai
export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name cannot exceed 80 characters."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address."),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(100, "Password cannot exceed 100 characters."),
});

// Ye Zod schema user login request body (email, password) validate karta hai
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

// Ye Zod schema GET /api/flights search query parameters validate karta hai
export const flightSearchSchema = z.object({
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  date: z
    .string()
    .trim()
    .regex(DATE_REGEX, "Date must be in YYYY-MM-DD format.")
    .optional(),
  airline: z.string().trim().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
});

// Ye Zod schema POST /api/bookings request body (flightId, passengerName, travelDate, seats) validate karta hai
export const createBookingSchema = z
  .object({
    flightId: z.string().trim().min(1, "Flight ID is required."),
    passengerName: z
      .string()
      .trim()
      .min(2, "Passenger name must be at least 2 characters.")
      .max(100, "Passenger name cannot exceed 100 characters."),
    travelDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, "Travel date must be in YYYY-MM-DD format."),
    seats: z
      .number({ message: "Seats must be a valid number." })
      .int("Seats must be a whole number.")
      .min(1, "You must book at least 1 seat.")
      .max(9, "A maximum of 9 seats are allowed per booking."),
  })
  .refine((data) => data.travelDate >= getTodayDateString(), {
    message: "Tickets cannot be booked for past dates.",
    path: ["travelDate"],
  });

// Ye Zod schema Admin Flight create ke liye scheduleType (daily/special), operatingDays, date, timings aur seatsTotal validate karta hai
export const adminFlightSchema = z
  .object({
    airline: z
      .string()
      .trim()
      .min(2, "Airline name must be at least 2 characters."),
    airlineCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, "Airline code must be 2–4 characters.")
      .max(4)
      .optional(),
    flightNumber: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "Flight number must be at least 3 characters."),
    from: z.string().trim().min(2, "Origin city is required."),
    fromCode: z.string().trim().toUpperCase().min(2).max(4).optional(),
    to: z.string().trim().min(2, "Destination city is required."),
    toCode: z.string().trim().toUpperCase().min(2).max(4).optional(),
    scheduleType: z.enum(["daily", "special"]),
    operatingDays: z
      .array(z.number().int().min(0).max(6))
      .optional()
      .default([]),
    date: z
      .string()
      .trim()
      .regex(DATE_REGEX, "Date must be in YYYY-MM-DD format.")
      .nullable()
      .optional(),
    departureTime: z
      .string()
      .trim()
      .regex(TIME_REGEX, "Departure time must be in 24-hour HH:MM format."),
    arrivalTime: z
      .string()
      .trim()
      .regex(TIME_REGEX, "Arrival time must be in 24-hour HH:MM format."),
    price: z
      .number({ message: "Price must be a valid number." })
      .positive("Price must be greater than 0."),
    seatsTotal: z
      .number({ message: "Total seats must be a valid number." })
      .int("Total seats must be a whole number.")
      .min(1, "Total seats must be at least 1.")
      .max(500, "Total seats cannot exceed 500."),
    status: z.enum(["scheduled", "cancelled"]).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.from.toLowerCase() === data.to.toLowerCase()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Origin and destination cities cannot be the same.",
        path: ["to"],
      });
    }

    if (timeToMinutes(data.arrivalTime) <= timeToMinutes(data.departureTime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Arrival time must be after departure time.",
        path: ["arrivalTime"],
      });
    }

    if (data.scheduleType === "special") {
      if (!data.date) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "A date is required for a special flight.",
          path: ["date"],
        });
      } else if (data.date < getTodayDateString()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Special flight date must be today or in the future.",
          path: ["date"],
        });
      }
    }

    if (data.scheduleType === "daily") {
      const uniqueDays = Array.from(new Set(data.operatingDays));
      if (uniqueDays.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Select at least one operating day for a daily flight.",
          path: ["operatingDays"],
        });
      }
    }
  });

// Ye Zod schema Admin Flight PATCH update me partial ya full schedule fields + status validate karta hai
export const adminFlightUpdateSchema = z.object({
  airline: z.string().trim().min(2).optional(),
  airlineCode: z.string().trim().toUpperCase().min(2).max(4).optional(),
  flightNumber: z.string().trim().toUpperCase().min(3).optional(),
  from: z.string().trim().min(2).optional(),
  fromCode: z.string().trim().toUpperCase().min(2).max(4).optional(),
  to: z.string().trim().min(2).optional(),
  toCode: z.string().trim().toUpperCase().min(2).max(4).optional(),
  scheduleType: z.enum(["daily", "special"]).optional(),
  operatingDays: z.array(z.number().int().min(0).max(6)).optional(),
  date: z
    .string()
    .trim()
    .regex(DATE_REGEX, "Date must be in YYYY-MM-DD format.")
    .nullable()
    .optional(),
  departureTime: z
    .string()
    .trim()
    .regex(TIME_REGEX, "Departure time must be in 24-hour HH:MM format.")
    .optional(),
  arrivalTime: z
    .string()
    .trim()
    .regex(TIME_REGEX, "Arrival time must be in 24-hour HH:MM format.")
    .optional(),
  price: z.number().positive("Price must be greater than 0.").optional(),
  seatsTotal: z
    .number()
    .int("Total seats must be a whole number.")
    .min(1, "Total seats must be at least 1.")
    .max(500)
    .optional(),
  status: z.enum(["scheduled", "cancelled"]).optional(),
});

// Ye Zod schema Admin Booking create request body (userId, flightId, passengerName, travelDate, seats) validate karta hai
export const adminCreateBookingSchema = z
  .object({
    userId: z.string().trim().min(1, "Please select a user."),
    flightId: z.string().trim().min(1, "Please select a flight."),
    passengerName: z
      .string()
      .trim()
      .min(2, "Passenger name must be at least 2 characters.")
      .max(100),
    travelDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, "Travel date must be in YYYY-MM-DD format."),
    seats: z
      .number({ message: "Seats must be a valid number." })
      .int("Seats must be a whole number.")
      .min(1, "At least 1 seat must be booked.")
      .max(9, "A maximum of 9 seats are allowed per booking."),
  })
  .refine((data) => data.travelDate >= getTodayDateString(), {
    message: "Bookings cannot be created for past dates.",
    path: ["travelDate"],
  });

// Ye Zod schema Admin User update request body (role ya isBlocked) validate karta hai
export const adminUpdateUserSchema = z
  .object({
    role: z.enum(["user", "admin"]).optional(),
    isBlocked: z.boolean().optional(),
  })
  .refine(
    (data) => data.role !== undefined || data.isBlocked !== undefined,
    {
      message: "At least one field (role or block status) must be provided.",
    }
  );

// Ye helper empty string ko null me convert karta hai taaki Gemini JSON fields cleanly validate hon. Input: unknown value. Output: trimmed string ya null.
function emptyStringToNull(value: unknown): unknown {
  if (typeof value === "string" && value.trim() === "") {
    return null;
  }
  return value;
}

// Ye Zod schema AI chat history ke ek single turn (role aur text) ko validate karta hai
export const aiChatHistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z
    .string()
    .trim()
    .min(1, "History message cannot be empty.")
    .max(1000, "History message cannot exceed 1000 characters."),
});

// Ye Zod schema POST /api/ai/chat request body (message 1-500 chars aur max 6 history items) validate karta hai
export const aiChatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(500, "Message cannot exceed 500 characters."),
  history: z
    .array(aiChatHistoryItemSchema)
    .max(6, "Chat history can contain at most 6 messages.")
    .optional()
    .default([]),
});

// Ye Zod schema Gemini Step 1 ke intent JSON output ko validate karta hai
export const aiIntentSchema = z.object({
  intent: z.enum(["flight_search", "general"]),
  from: z.preprocess(
    emptyStringToNull,
    z.string().trim().min(1).max(60).nullable().optional().default(null)
  ),
  to: z.preprocess(
    emptyStringToNull,
    z.string().trim().min(1).max(60).nullable().optional().default(null)
  ),
  date: z.preprocess(
    emptyStringToNull,
    z
      .string()
      .trim()
      .regex(DATE_REGEX, "Date must be YYYY-MM-DD")
      .nullable()
      .optional()
      .default(null)
  ),
  maxPrice: z
    .number()
    .positive()
    .finite()
    .nullable()
    .optional()
    .default(null),
});

// Ye helper Zod validation error se readable message nikalta hai. Input: ZodError. Output: pehle issue ka error message string.
export function getZodErrorMessage(error: z.ZodError): string {
  const firstIssue = error.issues[0];
  return firstIssue?.message ?? "Invalid input data.";
}
