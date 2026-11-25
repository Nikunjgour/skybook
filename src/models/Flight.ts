import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { FlightStatus } from "@/types";

// Ye interface MongoDB Flight document ke fields, total seats aur status ko define karta hai
export interface IFlight extends Document {
  airline: string;
  airlineCode: string;
  flightNumber: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  date: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  price: number;
  seatsTotal: number;
  seatsAvailable: number;
  status: FlightStatus;
}

// Ye schema flight ki schedule, route, price, total/available seats aur status store karta hai
const flightSchema = new Schema<IFlight>(
  {
    airline: {
      type: String,
      required: true,
      trim: true,
    },
    airlineCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    flightNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    from: {
      type: String,
      required: true,
      trim: true,
    },
    fromCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    to: {
      type: String,
      required: true,
      trim: true,
    },
    toCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
    },
    departureTime: {
      type: String,
      required: true,
      trim: true,
    },
    arrivalTime: {
      type: String,
      required: true,
      trim: true,
    },
    duration: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 1,
    },
    seatsTotal: {
      type: Number,
      required: true,
      min: 1,
      default: 60,
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["scheduled", "cancelled"],
      default: "scheduled",
    },
  },
  {
    versionKey: false,
    timestamps: false,
  }
);

// Ye compound index from + to + date ke basis par flight search queries ko fast banata hai
flightSchema.index({ from: 1, to: 1, date: 1 });

// Ye helper ensure karta hai ki hot-reload par Flight model duplicate na bane
const FlightModel: Model<IFlight> =
  (mongoose.models.Flight as Model<IFlight> | undefined) ??
  mongoose.model<IFlight>("Flight", flightSchema);

export default FlightModel;
