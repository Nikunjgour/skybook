import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Flight Details",
  description:
    "View flight itinerary, date-wise seat availability, baggage allowance, and confirm your booking on SkyBook.",
};

// Ye server layout /flights/[id] route ko SSR SEO metadata deta hai. Input: children ReactNode. Output: children passthrough.
export default function FlightDetailLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
