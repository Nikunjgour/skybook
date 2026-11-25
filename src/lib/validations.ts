import { z } from "zod";
import { getTodayDateString } from "@/lib/utils";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Ye helper HH:MM string ko minutes me convert karta hai taaki arrival > departure validate ho sake. Input: HH:MM time string. Output: total minutes number.
function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

// Ye Zod schema user signup request body (name, email, password) validate karta hai
export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name kam se kam 2 characters ka hona chahiye.")
    .max(80, "Name 80 characters se zyada nahi ho sakta."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Sahi email address enter karein."),
  password: z
    .string()
    .min(6, "Password kam se kam 6 characters ka hona chahiye.")
    .max(100, "Password bahut lamba hai."),
});

// Ye Zod schema user login request body (email, password) validate karta hai
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Sahi email address enter karein."),
  password: z.string().min(1, "Password zaruri hai."),
});

// Ye Zod schema GET /api/flights search query parameters validate karta hai
export const flightSearchSchema = z.object({
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  date: z
    .string()
    .trim()
    .regex(DATE_REGEX, "Date YYYY-MM-DD format me honi chahiye.")
    .optional(),
  airline: z.string().trim().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
});

// Ye Zod schema POST /api/bookings request body (flightId, passengerName, travelDate, seats) validate karta hai
export const createBookingSchema = z
  .object({
    flightId: z.string().trim().min(1, "Flight ID zaruri hai."),
    passengerName: z
      .string()
      .trim()
      .min(2, "Passenger name kam se kam 2 characters ka hona chahiye.")
      .max(100, "Passenger name 100 characters se zyada nahi ho sakta."),
    travelDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, "Travel date YYYY-MM-DD format me honi chahiye."),
    seats: z
      .number({ message: "Seats ek valid number hona chahiye." })
      .int("Seats whole number hona chahiye.")
      .min(1, "Kam se kam 1 seat book karni hogi.")
      .max(9, "Ek booking me maximum 9 seats allowed hain."),
  })
  .refine((data) => data.travelDate >= getTodayDateString(), {
    message: "Past date ke liye ticket book nahi kar sakte.",
    path: ["travelDate"],
  });

// Ye Zod schema Admin Flight create ke liye scheduleType (daily/special), operatingDays, date, timings aur seatsTotal validate karta hai
export const adminFlightSchema = z
  .object({
    airline: z
      .string()
      .trim()
      .min(2, "Airline naam kam se kam 2 characters ka hona chahiye."),
    airlineCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, "Airline code 2-4 characters ka hona chahiye.")
      .max(4)
      .optional(),
    flightNumber: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "Flight number kam se kam 3 characters ka hona chahiye."),
    from: z.string().trim().min(2, "Origin city zaruri hai."),
    fromCode: z.string().trim().toUpperCase().min(2).max(4).optional(),
    to: z.string().trim().min(2, "Destination city zaruri hai."),
    toCode: z.string().trim().toUpperCase().min(2).max(4).optional(),
    scheduleType: z.enum(["daily", "special"]),
    operatingDays: z
      .array(z.number().int().min(0).max(6))
      .optional()
      .default([]),
    date: z
      .string()
      .trim()
      .regex(DATE_REGEX, "Date YYYY-MM-DD format me honi chahiye.")
      .nullable()
      .optional(),
    departureTime: z
      .string()
      .trim()
      .regex(TIME_REGEX, "Departure time HH:MM (24-hour) format me hona chahiye."),
    arrivalTime: z
      .string()
      .trim()
      .regex(TIME_REGEX, "Arrival time HH:MM (24-hour) format me hona chahiye."),
    price: z
      .number({ message: "Price ek valid number hona chahiye." })
      .positive("Price 0 se zyada hona chahiye."),
    seatsTotal: z
      .number({ message: "Total seats ek valid number hona chahiye." })
      .int("Total seats whole number hona chahiye.")
      .min(1, "Total seats kam se kam 1 honi chahiye.")
      .max(500, "Total seats 500 se zyada nahi ho sakti."),
    status: z.enum(["scheduled", "cancelled"]).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.from.toLowerCase() === data.to.toLowerCase()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Origin aur destination ek hi city nahi ho sakte.",
        path: ["to"],
      });
    }

    if (timeToMinutes(data.arrivalTime) <= timeToMinutes(data.departureTime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Arrival time, departure time ke baad ka hona chahiye.",
        path: ["arrivalTime"],
      });
    }

    if (data.scheduleType === "special") {
      if (!data.date) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Special flight ke liye date select karna zaruri hai.",
          path: ["date"],
        });
      } else if (data.date < getTodayDateString()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Special flight ki date aaj ya aane wale din ki honi chahiye.",
          path: ["date"],
        });
      }
    }

    if (data.scheduleType === "daily") {
      const uniqueDays = Array.from(new Set(data.operatingDays));
      if (uniqueDays.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Daily flight ke liye kam se kam ek operating day chunein.",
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
    .regex(DATE_REGEX, "Date YYYY-MM-DD format me honi chahiye.")
    .nullable()
    .optional(),
  departureTime: z
    .string()
    .trim()
    .regex(TIME_REGEX, "Departure time HH:MM format me hona chahiye.")
    .optional(),
  arrivalTime: z
    .string()
    .trim()
    .regex(TIME_REGEX, "Arrival time HH:MM format me hona chahiye.")
    .optional(),
  price: z.number().positive("Price 0 se zyada hona chahiye.").optional(),
  seatsTotal: z
    .number()
    .int("Total seats whole number hona chahiye.")
    .min(1, "Total seats kam se kam 1 honi chahiye.")
    .max(500)
    .optional(),
  status: z.enum(["scheduled", "cancelled"]).optional(),
});

// Ye Zod schema Admin Booking create request body (userId, flightId, passengerName, travelDate, seats) validate karta hai
export const adminCreateBookingSchema = z
  .object({
    userId: z.string().trim().min(1, "User select karna zaruri hai."),
    flightId: z.string().trim().min(1, "Flight select karna zaruri hai."),
    passengerName: z
      .string()
      .trim()
      .min(2, "Passenger name kam se kam 2 characters ka hona chahiye.")
      .max(100),
    travelDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, "Travel date YYYY-MM-DD format me honi chahiye."),
    seats: z
      .number({ message: "Seats ek valid number hona chahiye." })
      .int("Seats whole number hona chahiye.")
      .min(1, "Kam se kam 1 seat book karni hogi.")
      .max(9, "Ek booking me maximum 9 seats allowed hain."),
  })
  .refine((data) => data.travelDate >= getTodayDateString(), {
    message: "Past date ke liye booking nahi kar sakte.",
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
      message: "Role ya block status me se kam se kam ek field zaruri hai.",
    }
  );

// Ye helper Zod validation error se readable message nikalta hai. Input: ZodError. Output: pehle issue ka error message string.
export function getZodErrorMessage(error: z.ZodError): string {
  const firstIssue = error.issues[0];
  return firstIssue?.message ?? "Invalid input data.";
}
