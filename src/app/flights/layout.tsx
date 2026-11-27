import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Search Flights",
  description:
    "Browse and filter daily and special flights by route, travel date, airline, and fare on SkyBook.",
};

// Ye server layout /flights route ko SSR SEO metadata deta hai. Input: children ReactNode. Output: children passthrough.
export default function FlightsLayout({ children }: { children: ReactNode }) {
  return children;
}
