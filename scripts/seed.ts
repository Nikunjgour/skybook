import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import FlightModel from "@/models/Flight";
import UserModel from "@/models/User";
import type { FlightScheduleType } from "@/types";

interface RouteTemplate {
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  durationMinutes: number;
  basePrice: number;
}

interface AirlineTemplate {
  airline: string;
  airlineCode: string;
  priceMultiplier: number;
}

interface SeedFlightInput {
  airline: string;
  airlineCode: string;
  flightNumber: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  scheduleType: FlightScheduleType;
  operatingDays: number[];
  date?: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  price: number;
  seatsTotal: number;
  status: "scheduled";
}

const ROUTES: RouteTemplate[] = [
  { from: "Delhi", fromCode: "DEL", to: "Mumbai", toCode: "BOM", durationMinutes: 135, basePrice: 4800 },
  { from: "Mumbai", fromCode: "BOM", to: "Delhi", toCode: "DEL", durationMinutes: 130, basePrice: 4750 },
  { from: "Delhi", fromCode: "DEL", to: "Bangalore", toCode: "BLR", durationMinutes: 170, basePrice: 5900 },
  { from: "Bangalore", fromCode: "BLR", to: "Delhi", toCode: "DEL", durationMinutes: 165, basePrice: 5800 },
  { from: "Delhi", fromCode: "DEL", to: "Kolkata", toCode: "CCU", durationMinutes: 145, basePrice: 5100 },
  { from: "Kolkata", fromCode: "CCU", to: "Delhi", toCode: "DEL", durationMinutes: 150, basePrice: 5200 },
  { from: "Delhi", fromCode: "DEL", to: "Hyderabad", toCode: "HYD", durationMinutes: 135, basePrice: 5000 },
  { from: "Hyderabad", fromCode: "HYD", to: "Delhi", toCode: "DEL", durationMinutes: 140, basePrice: 5050 },
  { from: "Delhi", fromCode: "DEL", to: "Goa", toCode: "GOI", durationMinutes: 160, basePrice: 5500 },
  { from: "Mumbai", fromCode: "BOM", to: "Goa", toCode: "GOI", durationMinutes: 75, basePrice: 3400 },
  { from: "Mumbai", fromCode: "BOM", to: "Bangalore", toCode: "BLR", durationMinutes: 110, basePrice: 4200 },
  { from: "Mumbai", fromCode: "BOM", to: "Chennai", toCode: "MAA", durationMinutes: 120, basePrice: 4400 },
  { from: "Bangalore", fromCode: "BLR", to: "Hyderabad", toCode: "HYD", durationMinutes: 75, basePrice: 3200 },
  { from: "Chennai", fromCode: "MAA", to: "Kolkata", toCode: "CCU", durationMinutes: 140, basePrice: 4950 },
  { from: "Pune", fromCode: "PNQ", to: "Delhi", toCode: "DEL", durationMinutes: 130, basePrice: 4650 },
  { from: "Pune", fromCode: "PNQ", to: "Bangalore", toCode: "BLR", durationMinutes: 95, basePrice: 3750 },
];

const AIRLINES: AirlineTemplate[] = [
  { airline: "IndiGo", airlineCode: "6E", priceMultiplier: 1.0 },
  { airline: "Air India", airlineCode: "AI", priceMultiplier: 1.15 },
  { airline: "Vistara", airlineCode: "UK", priceMultiplier: 1.24 },
  { airline: "Akasa Air", airlineCode: "QP", priceMultiplier: 0.94 },
  { airline: "SpiceJet", airlineCode: "SG", priceMultiplier: 0.9 },
];

const OPERATING_PATTERNS: number[][] = [
  [0, 1, 2, 3, 4, 5, 6],
  [1, 2, 3, 4, 5],
  [0, 6],
  [1, 3, 5],
  [2, 4, 6],
];

const DEPARTURE_MINUTES = [375, 510, 645, 810, 990, 1140, 1275];

// Ye helper .env file se environment variables load karta hai taaki standalone seed script MONGODB_URI aur ADMIN credentials padh sake. Input: koi nahi. Output: void.
function loadLocalEnv(): void {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    return;
  }
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const rawValue = line.slice(eqIndex + 1).trim();
    const value = rawValue.replace(/^(['"])(.*)\1$/, "$2");
    if (key && !process.env[key]) {
      process.env[key] = value;
    }
  }
}

// Ye helper aaj ki date me days add karke YYYY-MM-DD string return karta hai. Input: offset days number. Output: formatted date string.
function getFutureDate(daysFromToday: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Ye helper total minutes ko HH:MM 24-hour string me format karta hai. Input: minutes from midnight. Output: "HH:MM" string.
function formatMinutesToTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours = String(Math.floor(normalized / 60)).padStart(2, "0");
  const mins = String(normalized % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

// Ye helper duration minutes ko "Xh Ym" format me convert karta hai. Input: durationMinutes number. Output: readable duration string.
function formatDuration(durationMinutes: number): string {
  const hours = Math.floor(durationMinutes / 60);
  const mins = durationMinutes % 60;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`;
}

// Ye function daily (alag operatingDays patterns ke saath) aur special one-time flights milakar 48 flights generate karta hai. Input: koi nahi. Output: SeedFlightInput array.
function buildSeedFlights(): SeedFlightInput[] {
  const flights: SeedFlightInput[] = [];

  for (let i = 0; i < 48; i += 1) {
    const route = ROUTES[i % ROUTES.length];
    const airline = AIRLINES[i % AIRLINES.length];
    const depMinutes = DEPARTURE_MINUTES[i % DEPARTURE_MINUTES.length];
    const arrMinutes = depMinutes + route.durationMinutes;
    const dayOffset = ((i * 2) % 30) + 1;
    const flightNumDigits = 110 + i * 17;
    const priceVariance = (i % 4) * 150;
    const price =
      Math.round((route.basePrice * airline.priceMultiplier + priceVariance) / 50) *
      50;
    const seatsTotal = 45 + (i % 4) * 15;

    // Pehli 30 flights daily aur baaki 18 special one-time flights banate hain
    const isDaily = i < 30;
    const operatingDays = isDaily
      ? OPERATING_PATTERNS[i % OPERATING_PATTERNS.length]
      : [];

    flights.push({
      airline: airline.airline,
      airlineCode: airline.airlineCode,
      flightNumber: `${airline.airlineCode}-${flightNumDigits}`,
      from: route.from,
      fromCode: route.fromCode,
      to: route.to,
      toCode: route.toCode,
      scheduleType: isDaily ? "daily" : "special",
      operatingDays,
      date: isDaily ? undefined : getFutureDate(dayOffset),
      departureTime: formatMinutesToTime(depMinutes),
      arrivalTime: formatMinutesToTime(arrMinutes),
      duration: formatDuration(route.durationMinutes),
      price,
      seatsTotal,
      status: "scheduled",
    });
  }

  return flights;
}

// Ye helper .env ke ADMIN_EMAIL aur ADMIN_PASSWORD se pehla admin user create ya update karta hai (koi fallback password nahi). Input: koi nahi. Output: Promise<void>.
async function seedAdminUser(): Promise<void> {
  const adminEmailRaw = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();

  if (!adminEmailRaw || !adminPassword) {
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required in .env to run the seed script."
    );
  }

  const adminEmail = adminEmailRaw;

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await UserModel.findOneAndUpdate(
    { email: adminEmail },
    {
      $set: {
        name: "SkyBook Admin",
        email: adminEmail,
        passwordHash,
        role: "admin",
        isBlocked: false,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  process.stdout.write(`Admin user ready: ${adminEmail}\n`);
}

// Ye main seed function admin user seed karta hai aur purani flights replace karke daily/special flights database me insert karta hai. Input: koi nahi. Output: Promise<void>.
async function seedDatabase(): Promise<void> {
  loadLocalEnv();
  await connectDB();

  await seedAdminUser();

  await FlightModel.deleteMany({});
  const sampleFlights = buildSeedFlights();
  const inserted = await FlightModel.insertMany(sampleFlights);

  process.stdout.write(`Seed complete: ${inserted.length} flights added to the database.\n`);
  await mongoose.disconnect();
}

seedDatabase().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown seed error";
  process.stderr.write(`Seed script failed: ${message}\n`);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
