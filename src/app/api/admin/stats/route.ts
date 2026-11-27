import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import UserModel from "@/models/User";
import FlightModel from "@/models/Flight";
import BookingModel from "@/models/Booking";
import {
  isPopulatedFlight,
  isPopulatedUser,
  serializeFlight,
} from "@/lib/flight-availability";
import { handleServerError, successResponse } from "@/lib/api-response";

// Admin dashboard stats aur recent bookings hamesha real-time rakhne ke liye dynamic force karte hain
export const dynamic = "force-dynamic";

// Ye GET handler admin dashboard ke liye total users, flights, bookings, total booking value, aaj ki bookings aur recent 5 bookings return karta hai. Input: admin session cookie. Output: 200 AdminStats JSON ya 401/403 error.
export async function GET() {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    await connectDB();

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const [
      totalUsers,
      totalFlights,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
      todayBookings,
      valueAgg,
      recentBookingsDocs,
    ] = await Promise.all([
      UserModel.countDocuments({}),
      FlightModel.countDocuments({}),
      BookingModel.countDocuments({}),
      BookingModel.countDocuments({ status: "confirmed" }),
      BookingModel.countDocuments({ status: "cancelled" }),
      BookingModel.countDocuments({ createdAt: { $gte: startOfToday } }),
      BookingModel.aggregate<{ totalValue: number }>([
        { $match: { status: "confirmed" } },
        { $group: { _id: null, totalValue: { $sum: "$totalPrice" } } },
      ]),
      BookingModel.find({})
        .populate("userId", "name email")
        .populate("flightId")
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    const totalBookingValue = valueAgg[0]?.totalValue ?? 0;

    const recentBookings = recentBookingsDocs.map((booking) => {
      const flightDoc = isPopulatedFlight(booking.flightId)
        ? booking.flightId
        : null;
      const userDoc = isPopulatedUser(booking.userId) ? booking.userId : null;
      const travelDate = booking.travelDate || flightDoc?.date || "";

      return {
        id: booking._id.toString(),
        userId: userDoc
          ? userDoc._id.toString()
          : booking.userId
            ? booking.userId.toString()
            : "",
        flightId: flightDoc
          ? flightDoc._id.toString()
          : booking.flightId
            ? booking.flightId.toString()
            : "",
        passengerName: booking.passengerName,
        travelDate,
        seats: booking.seats,
        totalPrice: booking.totalPrice,
        bookingCode: booking.bookingCode,
        status: booking.status,
        createdAt: booking.createdAt.toISOString(),
        user: userDoc
          ? {
              id: userDoc._id.toString(),
              name: userDoc.name,
              email: userDoc.email,
            }
          : null,
        flight: flightDoc
          ? serializeFlight(flightDoc, {
              displayDate: travelDate,
              seatsAvailable: flightDoc.seatsAvailable ?? 0,
            })
          : null,
      };
    });

    return successResponse(
      {
        stats: {
          totalUsers,
          totalFlights,
          totalBookings,
          confirmedBookings,
          cancelledBookings,
          totalBookingValue,
          todayBookings,
          recentBookings,
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Failed to fetch dashboard statistics.");
  }
}
