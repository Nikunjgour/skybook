"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LogOut,
  Menu,
  Plane,
  Shield,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

// Ye Navbar component logo, route links, admin-only Admin Panel link, auth status aur mobile hamburger menu dikhata hai. Input: koi nahi. Output: responsive header JSX.
export function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const pathname = usePathname();
  const { user, isLoading, logout } = useAuth();

  // Ye helper check karta hai ki current URL path link href se match karta hai ya nahi. Input: href string. Output: boolean.
  function isActive(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  // Ye handler logout API call karke user ko Home par redirect karta hai. Input: koi nahi. Output: Promise<void>.
  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      setIsMenuOpen(false);
    } finally {
      setIsLoggingOut(false);
    }
  }

  const navLinks = user
    ? [
        { href: "/", label: "Home" },
        { href: "/flights", label: "Flights" },
        { href: "/bookings", label: "My Bookings" },
        ...(user.role === "admin"
          ? [{ href: "/admin", label: "Admin Panel" }]
          : []),
      ]
    : [
        { href: "/", label: "Home" },
        { href: "/flights", label: "Flights" },
      ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8"
      >
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm shadow-sky-600/25">
            <Plane className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-xl font-bold tracking-tight text-slate-900">
            Sky<span className="text-sky-600">Book</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition-colors duration-150",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500",
                isActive(link.href)
                  ? "bg-sky-50 font-semibold text-sky-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              {link.href === "/admin" && (
                <Shield className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
              )}
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          {isLoading ? (
            <div className="h-9 w-36 animate-pulse rounded-xl bg-slate-100" />
          ) : user ? (
            <>
              <span className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">
                <UserIcon className="h-4 w-4 text-sky-600" aria-hidden="true" />
                {user.name}
              </span>
              <Button
                variant="outline"
                size="sm"
                isLoading={isLoggingOut}
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-sky-600/20 transition-colors hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          aria-expanded={isMenuOpen}
          aria-controls="mobile-nav-menu"
          aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          onClick={() => setIsMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 md:hidden"
        >
          {isMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </nav>

      {isMenuOpen && (
        <div
          id="mobile-nav-menu"
          className="border-t border-slate-200 bg-white px-4 pb-5 pt-3 shadow-sm md:hidden"
        >
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMenuOpen(false)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  isActive(link.href)
                    ? "bg-sky-50 font-semibold text-sky-700"
                    : "text-slate-700 hover:bg-slate-100"
                )}
              >
                {link.href === "/admin" && (
                  <Shield className="h-4 w-4 text-sky-600" aria-hidden="true" />
                )}
                {link.label}
              </Link>
            ))}
          </div>
          <div className="mt-4 border-t border-slate-100 pt-4">
            {isLoading ? (
              <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
            ) : user ? (
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <UserIcon
                    className="h-4 w-4 text-sky-600"
                    aria-hidden="true"
                  />
                  {user.name}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  isLoading={isLoggingOut}
                  onClick={handleLogout}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Logout
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href="/login"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex h-10 items-center justify-center rounded-xl bg-sky-600 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
