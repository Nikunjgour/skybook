"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Lock, Mail, Plane, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError, signupApi } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

interface SignupErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

// Ye helper redirect query param ko sanitize karta hai taaki sirf safe internal routes par redirect ho. Input: raw redirect string ya null. Output: internal route path.
function getSafeRedirectPath(rawRedirect: string | null): string {
  if (!rawRedirect || !rawRedirect.startsWith("/") || rawRedirect.startsWith("//")) {
    return "/";
  }
  return rawRedirect;
}

// Ye SignupForm component /api/auth/signup ke through naya user account banata hai aur auto-login karta hai. Input: koi nahi. Output: signup form Card JSX.
export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading, setUser } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<SignupErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo = getSafeRedirectPath(searchParams.get("redirect"));

  // Agar user pehle se logged in hai to signup page se home/target route par bhejte hain
  useEffect(() => {
    if (!authLoading && user) {
      router.replace(redirectTo);
    }
  }, [authLoading, user, redirectTo, router]);

  // Ye function signup fields (name, email, password, confirmPassword) validate karta hai. Input: form state values. Output: SignupErrors object.
  function validate(): SignupErrors {
    const nextErrors: SignupErrors = {};

    if (name.trim().length < 2) {
      nextErrors.name = "Full name kam se kam 2 characters ka hona chahiye.";
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = "Email address zaruri hai.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Sahi email address enter karein.";
    }

    if (password.length < 6) {
      nextErrors.password = "Password kam se kam 6 characters ka hona chahiye.";
    }

    if (confirmPassword !== password) {
      nextErrors.confirmPassword = "Passwords match nahi kar rahe.";
    }

    return nextErrors;
  }

  // Ye function signup form submit hone par /api/auth/signup call karta hai aur auth context update karta hai. Input: FormEvent. Output: Promise<void>.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApiError(null);
    const validationErrors = validate();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const data = await signupApi({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setUser(data.user);
      router.push(redirectTo);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        setApiError(error.message);
      } else {
        setApiError("Account create karte waqt network error aaya.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding="lg" className="w-full max-w-md">
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
          <Plane className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          Create your account
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Join SkyBook to book flights and access tickets anytime
        </p>
      </div>

      {apiError && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{apiError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <Input
          label="Full Name"
          name="name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
          }}
          placeholder="Aarav Sharma"
          leftIcon={<User className="h-4 w-4" />}
          error={errors.name}
        />

        <Input
          label="Email Address"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          placeholder="aarav.sharma@skybook.in"
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email}
        />

        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) {
              setErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          placeholder="At least 6 characters"
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.password}
        />

        <Input
          label="Confirm Password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirmPassword) {
              setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            }
          }}
          placeholder="Re-enter your password"
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.confirmPassword}
        />

        <Button
          type="submit"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          className="mt-2"
        >
          Create Account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link
          href={
            redirectTo !== "/"
              ? `/login?redirect=${encodeURIComponent(redirectTo)}`
              : "/login"
          }
          className="font-semibold text-sky-600 hover:text-sky-700"
        >
          Login
        </Link>
      </p>
    </Card>
  );
}
