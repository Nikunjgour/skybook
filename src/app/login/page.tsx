import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Login — SkyBook",
  description: "Sign in to your SkyBook account to view bookings and tickets.",
};

// Ye LoginPage centered card layout me LoginForm render karta hai
export default function LoginPage() {
  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12 sm:px-6">
      <LoginForm />
    </div>
  );
}
