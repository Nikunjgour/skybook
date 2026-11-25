import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { FlightScheduleType, FlightStatus } from "@/types";

// Ye interface MongoDB Flight document ke fields, scheduleType, operatingDays aur total seats ko define karta hai
export interface IFlight extends Document {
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
  seatsAvailable?: number;
  status: FlightStatus;
}

// Ye schema flight ki route, scheduleType (daily/special), operatingDays, optional date, price aur total seats store karta hai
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
    scheduleType: {
      type: String,
      enum: ["daily", "special"],
      required: true,
      default: "special",
    },
    operatingDays: {
      type: [Number],
      default: [],
    },
    date: {
      type: String,
      trim: true,
      default: undefined,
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
      required: false,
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

// Ye compound indexes daily aur special flights dono ki search queries ko fast banate hain
flightSchema.index({ from: 1, to: 1, scheduleType: 1, date: 1 });
flightSchema.index({ scheduleType: 1, operatingDays: 1 });

// Ye helper ensure karta hai ki hot-reload par Flight model duplicate na bane
const FlightModel: Model<IFlight> =
  (mongoose.models.Flight as Model<IFlight> | undefined) ??
  mongoose.model<IFlight>("Flight", flightSchema);

export default FlightModel;
