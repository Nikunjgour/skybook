import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import FlightModel from "@/models/Flight";
import BookingModel from "@/models/Booking";
import { getTodayDateString } from "@/lib/utils";

// Ye helper .env file se MONGODB_URI aur baaki env vars load karta hai. Input: koi nahi. Output: void.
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

// Ye migration function purani flights ko "special" scheduleType deta hai aur purani bookings me flight ki date se travelDate populate karta hai. Input: koi nahi. Output: Promise<void>.
async function migrateSchedule(): Promise<void> {
  loadLocalEnv();
  await connectDB();

  const fallbackDate = getTodayDateString();

  // 1. Purani flights jinme scheduleType ya operatingDays nahi hai unhe "special" mark karte hain
  const flights = await FlightModel.find({});
  let flightsUpdated = 0;

  for (const flight of flights) {
    let changed = false;

    if (!flight.scheduleType) {
      flight.scheduleType = "special";
      changed = true;
    }

    if (flight.scheduleType === "special") {
      if (!Array.isArray(flight.operatingDays) || flight.operatingDays.length > 0) {
        flight.operatingDays = [];
        changed = true;
      }
      if (!flight.date) {
        flight.date = fallbackDate;
        changed = true;
      }
    } else if (!Array.isArray(flight.operatingDays)) {
      flight.operatingDays = [0, 1, 2, 3, 4, 5, 6];
      changed = true;
    }

    if (!flight.seatsTotal || flight.seatsTotal < 1) {
      flight.seatsTotal = flight.seatsAvailable && flight.seatsAvailable > 0 ? flight.seatsAvailable : 60;
      changed = true;
    }

    if (changed) {
      await flight.save();
      flightsUpdated += 1;
    }
  }

  // 2. Purani bookings jinme travelDate missing hai unme flight ki date daalte hain
  const bookings = await BookingModel.find({
    $or: [{ travelDate: { $exists: false } }, { travelDate: "" }, { travelDate: null }],
  });

  let bookingsUpdated = 0;
  for (const booking of bookings) {
    const flight = await FlightModel.findById(booking.flightId);
    const resolvedDate = flight?.date ?? booking.createdAt.toISOString().slice(0, 10);
    booking.travelDate = resolvedDate;
    await booking.save();
    bookingsUpdated += 1;
  }

  process.stdout.write(
    `Migration complete: ${flightsUpdated} flights updated, ${bookingsUpdated} bookings updated.\n`
  );
  await mongoose.disconnect();
}

migrateSchedule().catch(async (error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Unknown migration error";
  process.stderr.write(`Migration script failed: ${message}\n`);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
