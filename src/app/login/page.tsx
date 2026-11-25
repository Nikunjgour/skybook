import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/auth/LoginForm";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

export const metadata: Metadata = {
  title: "Login — SkyBook",
  description: "Sign in to your SkyBook account to view bookings and tickets.",
};

// Ye LoginPage server component logged-in user ko home par redirect karta hai warna centered LoginForm dikhata hai. Input: koi nahi. Output: login page JSX.
export default async function LoginPage() {
  const currentUser = await getCurrentUser();
  if (currentUser) {
    redirect("/");
  }

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12 sm:px-6">
      <Suspense
        fallback={
          <Card padding="lg" className="flex w-full max-w-md justify-center py-12">
            <Spinner label="Loading login form" />
          </Card>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
