import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Flight Seats & Bookings — Admin",
  description:
    "Inspect date-wise seat occupancy and passenger bookings for a flight on SkyBook Admin.",
};

// Ye server layout /admin/flights/[id] route ko SSR SEO metadata deta hai. Input: children ReactNode. Output: children passthrough.
export default function AdminFlightDetailLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
