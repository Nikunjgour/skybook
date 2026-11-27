import type { ReactNode } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import UserModel from "@/models/User";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  description: "Manage SkyBook flights, schedules, bookings, and user accounts.",
};

// Ye AdminLayout server component database se admin role verify karta hai aur AdminSidebar wrapper render karta hai. Input: children ReactNode. Output: protected admin layout JSX ya redirect.
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getCurrentUser();
  if (!session) {
    redirect("/login?redirect=/admin");
  }

  await connectDB();
  const dbUser = await UserModel.findById(session.userId);

  if (!dbUser || dbUser.isBlocked || dbUser.role !== "admin") {
    redirect("/");
  }

  return (
    <AdminSidebar adminName={dbUser.name} adminEmail={dbUser.email}>
      {children}
    </AdminSidebar>
  );
}
