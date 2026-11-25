import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "sky" | "success" | "danger" | "warning" | "neutral";

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  sky: "bg-sky-50 text-sky-700 border-sky-200/80",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  danger: "bg-rose-50 text-rose-700 border-rose-200/80",
  warning: "bg-amber-50 text-amber-700 border-amber-200/80",
  neutral: "bg-slate-100 text-slate-700 border-slate-200/80",
};

// Ye reusable Badge component booking status ya seat tags ko pill style me dikhata hai. Input: variant aur children. Output: span pill JSX.
export function Badge({
  variant = "neutral",
  children,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        BADGE_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
