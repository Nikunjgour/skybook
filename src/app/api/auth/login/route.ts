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

// Ye POST handler email aur password verify karke user ko login karta hai aur httpOnly JWT cookie set karta hai. Input: JSON { email, password }. Output: 200 user object (bina passwordHash ke).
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
      return errorResponse("Email ya password galat hai.", 401);
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return errorResponse("Email ya password galat hai.", 401);
    }

    const userData = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
    };

    const token = await signAuthToken({
      userId: userData.id,
      email: userData.email,
      name: userData.name,
    });

    const response = successResponse({ user: userData }, 200);
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    return handleServerError(error, "Login karte waqt error aaya.");
  }
}
