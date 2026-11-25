import crypto from "crypto";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { BookingStatus } from "@/types";
import FlightModel from "@/models/Flight";

// Ye interface MongoDB Booking document ke fields aur references ko define karta hai
export interface IBooking extends Document {
  userId: Types.ObjectId;
  flightId: Types.ObjectId;
  passengerName: string;
  seats: number;
  totalPrice: number;
  bookingCode: string;
  status: BookingStatus;
  createdAt: Date;
}

// Ye function har booking ke liye unique "SKY" + 6 random alphanumeric characters wala code banata hai. Input: koi nahi. Output: 9-character booking code string.
export function generateBookingCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `SKY${suffix}`;
}

// Ye schema user, flight reference, seats, server-calculated price aur booking status store karta hai
const bookingSchema = new Schema<IBooking>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    flightId: {
      type: Schema.Types.ObjectId,
      ref: "Flight",
      required: true,
    },
    passengerName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    seats: {
      type: Number,
      required: true,
      min: 1,
      max: 9,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    bookingCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      default: generateBookingCode,
    },
    status: {
      type: String,
      enum: ["confirmed", "cancelled"],
      default: "confirmed",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

// Ye helper ensure karta hai ki hot-reload par Booking model dubara define na ho
const BookingModel: Model<IBooking> =
  (mongoose.models.Booking as Model<IBooking> | undefined) ??
  mongoose.model<IBooking>("Booking", bookingSchema);

export interface CancelBookingResult {
  ok: boolean;
  status: number;
  error?: string;
  booking?: IBooking;
}

// Ye shared helper user aur admin dono ke liye booking atomically cancel karta hai aur flight ki seats wapas add karta hai. Input: bookingId aur optional requireOwnerId. Output: CancelBookingResult.
export async function cancelBookingAndRestoreSeats(
  bookingId: string,
  requireOwnerId?: string
): Promise<CancelBookingResult> {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    return { ok: false, status: 400, error: "Invalid booking ID format." };
  }

  const existingBooking = await BookingModel.findById(bookingId);
  if (!existingBooking) {
    return { ok: false, status: 404, error: "Booking nahi mili." };
  }

  if (
    requireOwnerId &&
    existingBooking.userId.toString() !== requireOwnerId
  ) {
    return {
      ok: false,
      status: 403,
      error: "Aap sirf apni booking cancel kar sakte hain.",
    };
  }

  if (existingBooking.status === "cancelled") {
    return {
      ok: false,
      status: 400,
      error: "Ye booking pehle hi cancel ho chuki hai.",
    };
  }

  const filter: Record<string, unknown> = {
    _id: bookingId,
    status: "confirmed",
  };
  if (requireOwnerId) {
    filter.userId = requireOwnerId;
  }

  // Atomic conditional update taaki concurrent double-cancel request se seats do baar add na hon
  const cancelledBooking = await BookingModel.findOneAndUpdate(
    filter,
    { $set: { status: "cancelled" } },
    { returnDocument: "after" }
  );

  if (!cancelledBooking) {
    return { ok: false, status: 400, error: "Booking cancel nahi ho saki." };
  }

  // Cancel hone par booked seats flight me wapas add karte hain
  await FlightModel.findByIdAndUpdate(cancelledBooking.flightId, {
    $inc: { seatsAvailable: cancelledBooking.seats },
  });

  return { ok: true, status: 200, booking: cancelledBooking };
}

export default BookingModel;
