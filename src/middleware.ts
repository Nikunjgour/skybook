import { NextResponse, type NextRequest } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";

// Ye middleware /bookings routes ko protect karta hai; valid JWT cookie na hone par user ko /login par redirect karta hai. Input: incoming NextRequest. Output: NextResponse.next() ya /login redirect.
export async function middleware(request: NextRequest) {
  const authUser = await getAuthUserFromRequest(request);

  if (!authUser) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

// Ye matcher config batata hai ki middleware sirf /bookings aur uske sub-routes par chale
export const config = {
  matcher: ["/bookings", "/bookings/:path*"],
};
