import { NextResponse } from "next/server";
import type { ApiErrorResponse, ApiSuccessResponse } from "@/types";

// Ye helper consistent success JSON response return karta hai. Input: data aur optional HTTP status (default 200). Output: NextResponse JSON.
export function successResponse<T>(
  data: T,
  status = 200
): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      data,
    },
    { status }
  );
}

// Ye helper consistent error JSON response return karta hai. Input: error message aur HTTP status (default 400). Output: NextResponse JSON.
export function errorResponse(
  error: string,
  status = 400
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      success: false,
      error,
    },
    { status }
  );
}

// Ye helper unexpected server errors ko safely handle karta hai bina secrets ya stack trace leak kiye. Input: unknown error aur fallback message. Output: 500 NextResponse JSON.
export function handleServerError(
  error: unknown,
  fallbackMessage = "Server error aaya hai. Thodi der baad dubara koshish karein."
): NextResponse<ApiErrorResponse> {
  const message =
    error instanceof Error ? error.message : "Unknown server error";
  // Production logs me sensitive env vars ya secrets print nahi karte
  console.error("[SkyBook API Error]:", message);
  return errorResponse(fallbackMessage, 500);
}
