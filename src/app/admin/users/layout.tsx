import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Manage Users — Admin",
  description:
    "Search users, update roles, and block or remove accounts on SkyBook Admin.",
};

// Ye server layout /admin/users route ko SSR SEO metadata deta hai. Input: children ReactNode. Output: children passthrough.
export default function AdminUsersLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
