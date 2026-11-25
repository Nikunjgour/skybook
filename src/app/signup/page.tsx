import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SignupForm } from "@/components/auth/SignupForm";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

export const metadata: Metadata = {
  title: "Sign Up — SkyBook",
  description: "Create a free SkyBook account to book flights easily.",
};

// Ye SignupPage server component logged-in user ko home par redirect karta hai warna SignupForm dikhata hai. Input: koi nahi. Output: signup page JSX.
export default async function SignupPage() {
  const currentUser = await getCurrentUser();
  if (currentUser) {
    redirect("/");
  }

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12 sm:px-6">
      <Suspense
        fallback={
          <Card padding="lg" className="flex w-full max-w-md justify-center py-12">
            <Spinner label="Loading signup form" />
          </Card>
        }
      >
        <SignupForm />
      </Suspense>
    </div>
  );
}
