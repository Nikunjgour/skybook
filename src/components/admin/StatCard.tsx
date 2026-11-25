import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

type StatAccent = "sky" | "emerald" | "amber" | "violet" | "slate";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  accent?: StatAccent;
}

const ACCENT_CLASSES: Record<StatAccent, string> = {
  sky: "bg-sky-50 text-sky-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  violet: "bg-violet-50 text-violet-600",
  slate: "bg-slate-100 text-slate-700",
};

// Ye StatCard component admin dashboard par ek metric (value, label, icon, subtitle) dikhata hai. Input: StatCardProps. Output: rounded-2xl stat card JSX.
export function StatCard({
  title,
  value,
  subtitle,
  icon,
  accent = "sky",
}: StatCardProps) {
  return (
    <Card padding="md" className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </p>
        <p className="mt-2 truncate text-2xl font-bold text-slate-900">
          {value}
        </p>
        {subtitle && (
          <p className="mt-1 truncate text-xs text-slate-500">{subtitle}</p>
        )}
      </div>
      <div
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
          ACCENT_CLASSES[accent]
        )}
      >
        {icon}
      </div>
    </Card>
  );
}
