import { connectDB } from "@/lib/db";
import UserModel from "@/models/User";
import { clearAuthCookie, getCurrentUser } from "@/lib/auth";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Current user session aur block status hamesha fresh verify karne ke liye dynamic force karte hain
export const dynamic = "force-dynamic";

// Ye GET handler current logged-in user ki fresh safe details (role aur isBlocked ke saath, bina passwordHash) return karta hai. Input: request cookie. Output: 200 user object ya 401/403 error.
export async function GET() {
  try {
    const authPayload = await getCurrentUser();
    if (!authPayload) {
      return errorResponse("Authentication is required.", 401);
    }

    await connectDB();

    const user = await UserModel.findById(authPayload.userId);
    if (!user) {
      return errorResponse("Your session is invalid or expired.", 401);
    }

    if (user.isBlocked) {
      const blockedResponse = errorResponse(
        "Your account has been blocked.",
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
    return handleServerError(error, "Unable to verify current user session.");
  }
}
