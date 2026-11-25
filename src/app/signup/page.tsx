import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Sign Up — SkyBook",
  description: "Create a free SkyBook account to book flights easily.",
};

// Ye SignupPage centered card layout me SignupForm render karta hai
export default function SignupPage() {
  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12 sm:px-6">
      <SignupForm />
    </div>
  );
}
