import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "E-Ticket",
  description:
    "View and print your confirmed SkyBook flight booking confirmation and boarding pass summary.",
};

// Ye server layout /bookings/[id] route ko SSR SEO metadata deta hai. Input: children ReactNode. Output: children passthrough.
export default function BookingDetailLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
