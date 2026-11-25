import crypto from "crypto";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { BookingStatus } from "@/types";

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

export default BookingModel;
