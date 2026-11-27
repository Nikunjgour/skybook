import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import UserModel from "@/models/User";
import { setAuthCookie, signAuthToken } from "@/lib/auth";
import { getZodErrorMessage, signupSchema } from "@/lib/validations";
import {
  errorResponse,
  handleServerError,
  successResponse,
} from "@/lib/api-response";

// Ye POST handler naya user account ("user" role ke saath) banata hai, password hash karta hai aur JWT cookie set karta hai. Input: JSON { name, email, password }. Output: 201 created user (bina passwordHash ke).
export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(getZodErrorMessage(parsed.error), 400);
    }

    const { name, email, password } = parsed.data;

    await connectDB();

    // Duplicate email check karte hain taaki ek email se do accounts na banein
    const existingUser = await UserModel.findOne({ email });
    if (existingUser) {
      return errorResponse("An account with this email is already registered.", 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newUser = await UserModel.create({
      name,
      email,
      passwordHash,
      role: "user",
      isBlocked: false,
    });

    const userData = {
      id: newUser._id.toString(),
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      isBlocked: newUser.isBlocked,
      createdAt: newUser.createdAt.toISOString(),
    };

    const token = await signAuthToken({
      userId: userData.id,
      email: userData.email,
      name: userData.name,
      role: userData.role,
    });

    const response = successResponse({ user: userData }, 201);
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    return handleServerError(error, "Unable to create your account. Please try again.");
  }
}
