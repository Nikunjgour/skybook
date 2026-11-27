import mongoose from "mongoose";
import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import UserModel from "@/models/User";
import BookingModel, { cancelBookingAndRestoreSeats } from "@/models/Booking";
import { adminUpdateUserSchema, getZodErrorMessage } from "@/lib/validations";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Admin user mutation route ko dynamic rakhte hain
export const dynamic = "force-dynamic";

interface AdminUserRouteContext {
  params: Promise<{ id: string }>;
}

// Ye PATCH handler admin ko kisi user ka role ("user" | "admin") ya block status badalne deta hai (self aur last-admin safety guards ke saath). Input: route param id aur JSON { role?, isBlocked? }. Output: 200 updated user.
export async function PATCH(
  request: NextRequest,
  context: AdminUserRouteContext
) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid user ID format.", 400);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    const parsed = adminUpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(getZodErrorMessage(parsed.error), 400);
    }

    const { role, isBlocked } = parsed.data;
    const isSelf = id === guard.admin._id.toString();

    if (isSelf && role === "user") {
      return errorResponse("You cannot remove your own admin role.", 400);
    }

    if (isSelf && isBlocked === true) {
      return errorResponse("You cannot block your own account.", 400);
    }

    await connectDB();

    const targetUser = await UserModel.findById(id);
    if (!targetUser) {
      return errorResponse("User not found.", 404);
    }

    // Agar kisi admin ko demote kar rahe hain to confirm karte hain ki kam se kam 1 aur admin bache
    if (targetUser.role === "admin" && role === "user") {
      const adminCount = await UserModel.countDocuments({ role: "admin" });
      if (adminCount <= 1) {
        return errorResponse(
          "Cannot demote the last remaining administrator.",
          400
        );
      }
    }

    if (role !== undefined) {
      targetUser.role = role;
    }
    if (isBlocked !== undefined) {
      targetUser.isBlocked = isBlocked;
    }

    await targetUser.save();

    return successResponse(
      {
        user: {
          id: targetUser._id.toString(),
          name: targetUser.name,
          email: targetUser.email,
          role: targetUser.role,
          isBlocked: targetUser.isBlocked,
          createdAt: targetUser.createdAt.toISOString(),
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Failed to update user.");
  }
}

// Ye DELETE handler user ko delete karne se pehle uski saari confirmed bookings cancel karke seats wapas karta hai (self aur last-admin guards ke saath). Input: route param id. Output: 200 success message.
export async function DELETE(
  _request: NextRequest,
  context: AdminUserRouteContext
) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid user ID format.", 400);
    }

    if (id === guard.admin._id.toString()) {
      return errorResponse("You cannot delete your own account.", 400);
    }

    await connectDB();

    const targetUser = await UserModel.findById(id);
    if (!targetUser) {
      return errorResponse("User not found.", 404);
    }

    if (targetUser.role === "admin") {
      const adminCount = await UserModel.countDocuments({ role: "admin" });
      if (adminCount <= 1) {
        return errorResponse(
          "Cannot delete the last remaining administrator.",
          400
        );
      }
    }

    // User ki saari confirmed bookings cancel karke flights ki seats wapas restore karte hain
    const confirmedBookings = await BookingModel.find({
      userId: targetUser._id,
      status: "confirmed",
    });

    for (const booking of confirmedBookings) {
      await cancelBookingAndRestoreSeats(booking._id.toString());
    }

    await UserModel.findByIdAndDelete(id);

    return successResponse(
      {
        message: "User deleted and all their confirmed bookings have been cancelled.",
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Failed to delete user.");
  }
}
