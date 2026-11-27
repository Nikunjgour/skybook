import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import type { AuthTokenPayload, UserRole } from "@/types";
import { connectDB } from "@/lib/db";
import UserModel, { type IUser } from "@/models/User";
import { errorResponse } from "@/lib/api-response";

// Ye cookie naam poore app me JWT session token store karne ke liye use hota hai
export const AUTH_COOKIE_NAME = "skybook_token";

// Ye duration 7 din (seconds me) ke barabar hai cookie expiry ke liye
const SEVEN_DAYS_IN_SECONDS = 60 * 60 * 24 * 7;

// Ye helper environment se JWT_SECRET padh kar Uint8Array key return karta hai. Input: koi nahi. Output: jose signing key.
function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("JWT_SECRET environment variable is missing or too short (minimum 16 characters).");
  }
  return new TextEncoder().encode(secret);
}

// Ye function user details aur role ke liye 7 din valid HS256 JWT token generate karta hai. Input: AuthTokenPayload. Output: signed JWT string.
export async function signAuthToken(
  payload: AuthTokenPayload
): Promise<string> {
  const secretKey = getJwtSecretKey();
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey);
}

// Ye function JWT token verify karke payload (role ke saath) return karta hai ya invalid hone par null deta hai. Input: token string. Output: AuthTokenPayload ya null.
export async function verifyAuthToken(
  token: string
): Promise<AuthTokenPayload | null> {
  try {
    const secretKey = getJwtSecretKey();
    const { payload } = await jwtVerify(token, secretKey);

    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string"
    ) {
      return null;
    }

    const role: UserRole = payload.role === "admin" ? "admin" : "user";

    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role,
    };
  } catch {
    return null;
  }
}

// Ye helper response par httpOnly auth cookie set karta hai (production me secure, sameSite=lax, 7 din). Input: NextResponse aur JWT token. Output: void.
export function setAuthCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SEVEN_DAYS_IN_SECONDS,
  });
}

// Ye helper auth cookie ko clear karta hai logout ke time. Input: NextResponse. Output: void.
export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

// Ye function Next.js request cookies se current logged-in user verify karke return karta hai. Input: koi nahi. Output: AuthTokenPayload ya null.
export async function getCurrentUser(): Promise<AuthTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  return verifyAuthToken(token);
}

export type ActiveUserGuardResult =
  | { ok: true; user: IUser }
  | { ok: false; response: NextResponse };

export type AdminGuardResult =
  | { ok: true; admin: IUser }
  | { ok: false; response: NextResponse };

// Ye helper JWT verify karke database se fresh active user check karta hai; blocked ya deleted user ho to 401/403 deta hai. Input: optional 401 message. Output: ActiveUserGuardResult.
export async function requireActiveUser(
  unauthenticatedMessage = "Authentication is required."
): Promise<ActiveUserGuardResult> {
  const authPayload = await getCurrentUser();
  if (!authPayload) {
    return {
      ok: false,
      response: errorResponse(unauthenticatedMessage, 401),
    };
  }

  await connectDB();

  const dbUser = await UserModel.findById(authPayload.userId);
  if (!dbUser) {
    return {
      ok: false,
      response: errorResponse("Your session is invalid or expired.", 401),
    };
  }

  if (dbUser.isBlocked) {
    const blockedResponse = errorResponse("Your account has been blocked.", 403);
    clearAuthCookie(blockedResponse);
    return { ok: false, response: blockedResponse };
  }

  return { ok: true, user: dbUser };
}

// Ye helper admin APIs me active user verify karke admin role check karta hai. Input: koi nahi. Output: AdminGuardResult (admin IUser ya 401/403 NextResponse).
export async function requireAdmin(): Promise<AdminGuardResult> {
  const activeGuard = await requireActiveUser();
  if (!activeGuard.ok) {
    return activeGuard;
  }

  if (activeGuard.user.role !== "admin") {
    return {
      ok: false,
      response: errorResponse(
        "Access denied: Only administrators can perform this action.",
        403
      ),
    };
  }

  return { ok: true, admin: activeGuard.user };
}
