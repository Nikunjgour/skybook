import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Manage Bookings — Admin",
  description:
    "Review passenger bookings, create bookings for active users, and manage cancellations on SkyBook Admin.",
};

// Ye server layout /admin/bookings route ko SSR SEO metadata deta hai. Input: children ReactNode. Output: children passthrough.
export default function AdminBookingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
