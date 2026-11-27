import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "My Bookings",
  description:
    "View your confirmed and cancelled flight reservations and download e-tickets on SkyBook.",
};

// Ye server layout /bookings route ko SSR SEO metadata deta hai. Input: children ReactNode. Output: children passthrough.
export default function BookingsLayout({ children }: { children: ReactNode }) {
  return children;
}
