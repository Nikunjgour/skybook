import { connectDB } from "@/lib/db";
import UserModel from "@/models/User";
import { getCurrentUser } from "@/lib/auth";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Ye GET handler current logged-in user ki safe details return karta hai (passwordHash kabhi nahi). Input: request cookie. Output: 200 user object ya 401 Unauthorized.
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

    return successResponse(
      {
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          createdAt: user.createdAt.toISOString(),
        },
      },
      200
    );
  } catch (error) {
    return handleServerError(error, "Current user fetch karne me error aaya.");
  }
}
