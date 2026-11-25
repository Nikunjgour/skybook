import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import UserModel from "@/models/User";
import BookingModel from "@/models/Booking";
import { handleServerError, successResponse } from "@/lib/api-response";

// Ye helper regex special characters ko escape karta hai safe search ke liye. Input: text string. Output: escaped regex string.
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Ye GET handler admin ke liye saare users (bina passwordHash ke) search, role, block status, bookingsCount aur pagination ke saath return karta hai. Input: query params. Output: 200 users + pagination.
export async function GET(request: NextRequest) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { searchParams } = request.nextUrl;
    const search = (searchParams.get("search") ?? "").trim();
    const role = (searchParams.get("role") ?? "all").trim();
    const status = (searchParams.get("status") ?? "all").trim();
    const pageRaw = Number(searchParams.get("page") ?? "1");
    const limitRaw = Number(searchParams.get("limit") ?? "10");

    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1
        ? Math.min(50, Math.floor(limitRaw))
        : 10;

    await connectDB();

    const conditions: Array<Record<string, unknown>> = [];

    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      conditions.push({
        $or: [{ name: regex }, { email: regex }],
      });
    }

    if (role === "user" || role === "admin") {
      conditions.push({ role });
    }

    if (status === "blocked") {
      conditions.push({ isBlocked: true });
    } else if (status === "active") {
      conditions.push({ isBlocked: false });
    }

    const query = conditions.length > 0 ? { $and: conditions } : {};

    const [total, usersDocs] = await Promise.all([
      UserModel.countDocuments(query),
      UserModel.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ]);

    const userIds = usersDocs.map((user) => user._id);
    const bookingsAgg = await BookingModel.aggregate<{
      _id: string;
      count: number;
    }>([
      { $match: { userId: { $in: userIds } } },
      { $group: { _id: "$userId", count: { $sum: 1 } } },
    ]);

    const bookingsCountMap = new Map<string, number>();
    for (const row of bookingsAgg) {
      bookingsCountMap.set(String(row._id), row.count);
    }

    const users = usersDocs.map((user) => {
      const id = user._id.toString();
      return {
        id,
        name: user.name,
        email: user.email,
        role: user.role,
        isBlocked: user.isBlocked,
        createdAt: user.createdAt.toISOString(),
        bookingsCount: bookingsCountMap.get(id) ?? 0,
      };
    });

    return successResponse(
      {
        users,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Users list fetch karne me error aaya.");
  }
}
