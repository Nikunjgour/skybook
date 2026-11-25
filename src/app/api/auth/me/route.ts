import { connectDB } from "@/lib/db";
import UserModel from "@/models/User";
import { clearAuthCookie, getCurrentUser } from "@/lib/auth";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Ye GET handler current logged-in user ki fresh safe details (role aur isBlocked ke saath, bina passwordHash) return karta hai. Input: request cookie. Output: 200 user object ya 401/403 error.
export async function GET() {
  try {
    const authPayload = await getCurrentUser();
    if (!authPayload) {
      return errorResponse("Authentication zaruri hai.", 401);
    }

    await connectDB();

    const user = await UserModel.findById(authPayload.userId);
    if (!user) {
      return errorResponse("User session valid nahi hai.", 401);
    }

    if (user.isBlocked) {
      const blockedResponse = errorResponse(
        "Aapka account block kar diya gaya hai.",
        403
      );
      clearAuthCookie(blockedResponse);
      return blockedResponse;
    }

    return successResponse(
      {
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          isBlocked: user.isBlocked,
          createdAt: user.createdAt.toISOString(),
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Current user fetch karne me error aaya.");
  }
}
