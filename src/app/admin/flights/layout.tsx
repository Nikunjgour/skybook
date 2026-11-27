import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Manage Flights — Admin",
  description:
    "Create, edit, and manage daily and special flight schedules on SkyBook Admin.",
};

// Ye server layout /admin/flights route ko SSR SEO metadata deta hai. Input: children ReactNode. Output: children passthrough.
export default function AdminFlightsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
