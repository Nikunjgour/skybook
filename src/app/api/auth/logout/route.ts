import { clearAuthCookie } from "@/lib/auth";
import { successResponse } from "@/lib/api-response";

// Ye POST handler user ka auth cookie clear karke logout karta hai. Input: koi nahi. Output: 200 success message.
export async function POST() {
  const response = successResponse({ message: "Logged out successfully." }, 200);
  clearAuthCookie(response);
  return response;
}
