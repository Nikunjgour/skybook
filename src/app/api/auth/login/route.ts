import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import UserModel from "@/models/User";
import { setAuthCookie, signAuthToken } from "@/lib/auth";
import { getZodErrorMessage, loginSchema } from "@/lib/validations";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Ye POST handler email aur password verify karta hai, blocked account check karta hai aur role ke saath JWT cookie set karta hai. Input: JSON { email, password }. Output: 200 user object (bina passwordHash ke) ya 401/403 error.
export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(getZodErrorMessage(parsed.error), 400);
    }

    const { email, password } = parsed.data;

    await connectDB();

    // Password verify karne ke liye explicitly +passwordHash select karte hain
    const user = await UserModel.findOne({ email }).select("+passwordHash");
    if (!user) {
      return errorResponse("Invalid email or password.", 401);
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return errorResponse("Invalid email or password.", 401);
    }

    // Blocked user ko login karne se rokte hain
    if (user.isBlocked) {
      return errorResponse(
        "Your account has been blocked by an administrator. Please contact support.",
        403
      );
    }

    const userData = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isBlocked: user.isBlocked,
      createdAt: user.createdAt.toISOString(),
    };

    const token = await signAuthToken({
      userId: userData.id,
      email: userData.email,
      name: userData.name,
      role: userData.role,
    });

    const response = successResponse({ user: userData }, 200);
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    return handleServerError(error, "Unable to sign in. Please try again.");
  }
}
