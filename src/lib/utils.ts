import type { TimeSlot } from "@/types";

// Ye helper multiple Tailwind classes ko safely merge karta hai
export function cn(...classes: Array<string | undefined | false | null>): string {
  return classes.filter(Boolean).join(" ");
}

// Ye function price ko ₹ (Indian Rupee) format me dikhata hai
export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

// Ye function YYYY-MM-DD date string ko readable format (e.g. Tue, 1 Dec 2026) me convert karta hai
export function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) return dateStr;

  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

// Ye function 24-hour time string (e.g. "14:30") ko 12-hour AM/PM format me dikhata hai
export function formatTime(timeStr: string): string {
  const [hourStr, minuteStr] = timeStr.split(":");
  const hours = Number(hourStr);
  const minutes = Number(minuteStr);

  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return timeStr;
  }

  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  const paddedMinute = String(minutes).padStart(2, "0");

  return `${String(displayHour).padStart(2, "0")}:${paddedMinute} ${period}`;
}

// Ye function departure aur arrival time ke beech ka total duration calculate karta hai
export function calculateDuration(departureTime: string, arrivalTime: string): string {
  const [depH, depM] = departureTime.split(":").map(Number);
  const [arrH, arrM] = arrivalTime.split(":").map(Number);

  if (
    Number.isNaN(depH) ||
    Number.isNaN(depM) ||
    Number.isNaN(arrH) ||
    Number.isNaN(arrM)
  ) {
    return "--";
  }

  const depMinutes = depH * 60 + depM;
  let arrMinutes = arrH * 60 + arrM;

  // Agar flight raat ko cross kare to agle din ke minutes add karte hain
  if (arrMinutes < depMinutes) {
    arrMinutes += 24 * 60;
  }

  const diff = arrMinutes - depMinutes;
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;

  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

// Ye function departure time ke hisaab se time slot category return karta hai
export function getTimeSlot(timeStr: string): TimeSlot {
  const hour = Number(timeStr.split(":")[0]);
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}
