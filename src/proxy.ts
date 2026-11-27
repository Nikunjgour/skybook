import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const AUTH_COOKIE_NAME = "skybook_token";

// Ye helper request cookie se JWT token verify karke userId aur role return karta hai. Input: NextRequest. Output: { userId, role } ya null.
async function getProxySession(
  request: NextRequest
): Promise<{ userId: string; role: "user" | "admin" } | null> {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(secret)
    );
    if (typeof payload.userId !== "string") {
      return null;
    }
    const role = payload.role === "admin" ? "admin" : "user";
    return { userId: payload.userId, role };
  } catch {
    return null;
  }
}

// Ye Next.js 16 proxy function /bookings aur /admin routes ko protect karta hai; login na hone par /login aur non-admin hone par Home redirect karta hai. Input: incoming NextRequest. Output: NextResponse.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await getProxySession(request);

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/admin") && session.role !== "admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

// Ye matcher config batata hai ki proxy /bookings/* aur /admin/* routes par chale
export const config = {
  matcher: ["/bookings", "/bookings/:path*", "/admin", "/admin/:path*"],
};
