import { z } from "zod";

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
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date YYYY-MM-DD format me honi chahiye.")
    .optional(),
  airline: z.string().trim().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
});

// Ye Zod schema POST /api/bookings request body (flightId, passengerName, seats) validate karta hai
export const createBookingSchema = z.object({
  flightId: z.string().trim().min(1, "Flight ID zaruri hai."),
  passengerName: z
    .string()
    .trim()
    .min(2, "Passenger name kam se kam 2 characters ka hona chahiye.")
    .max(100, "Passenger name 100 characters se zyada nahi ho sakta."),
  seats: z
    .number({ message: "Seats ek valid number hona chahiye." })
    .int("Seats whole number hona chahiye.")
    .min(1, "Kam se kam 1 seat book karni hogi.")
    .max(9, "Ek booking me maximum 9 seats allowed hain."),
});

// Ye helper Zod validation error se readable message nikalta hai. Input: ZodError. Output: pehle issue ka error message string.
export function getZodErrorMessage(error: z.ZodError): string {
  const firstIssue = error.issues[0];
  return firstIssue?.message ?? "Invalid input data.";
}
