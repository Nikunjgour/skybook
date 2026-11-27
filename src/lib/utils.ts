import type { PopularDestination, TimeSlot } from "@/types";

// Ye static list search form suggestions ke liye popular Indian cities aur airport codes rakhti hai
export const POPULAR_CITIES: Array<{ city: string; code: string }> = [
  { city: "Delhi", code: "DEL" },
  { city: "Mumbai", code: "BOM" },
  { city: "Bangalore", code: "BLR" },
  { city: "Kolkata", code: "CCU" },
  { city: "Hyderabad", code: "HYD" },
  { city: "Chennai", code: "MAA" },
  { city: "Goa", code: "GOI" },
  { city: "Pune", code: "PNQ" },
];

// Ye static list home page ke popular route cards dikhane ke liye use hoti hai
export const POPULAR_DESTINATIONS: PopularDestination[] = [
  {
    city: "Mumbai",
    code: "BOM",
    fromCity: "Delhi",
    tagline: "Financial hub & coastal skyline",
    startingPrice: 4300,
    flightCount: 4,
  },
  {
    city: "Goa",
    code: "GOI",
    fromCity: "Delhi",
    tagline: "Sun-kissed beaches & relaxed vibes",
    startingPrice: 3400,
    flightCount: 3,
  },
  {
    city: "Bangalore",
    code: "BLR",
    fromCity: "Delhi",
    tagline: "Garden city & tech capital",
    startingPrice: 4200,
    flightCount: 4,
  },
  {
    city: "Hyderabad",
    code: "HYD",
    fromCity: "Delhi",
    tagline: "Heritage forts & vibrant food",
    startingPrice: 3200,
    flightCount: 3,
  },
  {
    city: "Kolkata",
    code: "CCU",
    fromCity: "Delhi",
    tagline: "Cultural capital & iconic landmarks",
    startingPrice: 4950,
    flightCount: 3,
  },
  {
    city: "Chennai",
    code: "MAA",
    fromCity: "Mumbai",
    tagline: "Coastal temples & Marina breeze",
    startingPrice: 4400,
    flightCount: 2,
  },
];

// Ye mapping 0-6 weekday numbers ko short readable day labels me convert karne ke liye hai (0 = Sun)
export const WEEKDAY_LABELS: Array<{ day: number; short: string; label: string }> = [
  { day: 1, short: "Mon", label: "Monday" },
  { day: 2, short: "Tue", label: "Tuesday" },
  { day: 3, short: "Wed", label: "Wednesday" },
  { day: 4, short: "Thu", label: "Thursday" },
  { day: 5, short: "Fri", label: "Friday" },
  { day: 6, short: "Sat", label: "Saturday" },
  { day: 0, short: "Sun", label: "Sunday" },
];

const SHORT_DAY_BY_INDEX = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Ye helper operatingDays array (0-6) ko readable summary ("Every day", "Mon–Fri", "Mon, Wed, Fri") me format karta hai. Input: operatingDays number[]. Output: string.
export function formatOperatingDays(operatingDays: number[]): string {
  const unique = Array.from(new Set(operatingDays)).filter(
    (d) => d >= 0 && d <= 6
  );
  if (unique.length === 7) return "Daily";

  const sortedMonFirst = [...unique].sort((a, b) => {
    const orderA = a === 0 ? 7 : a;
    const orderB = b === 0 ? 7 : b;
    return orderA - orderB;
  });

  if (
    sortedMonFirst.length === 5 &&
    sortedMonFirst.every((d, i) => d === i + 1)
  ) {
    return "Mon–Fri";
  }

  if (
    sortedMonFirst.length === 2 &&
    sortedMonFirst[0] === 6 &&
    sortedMonFirst[1] === 0
  ) {
    return "Sat–Sun";
  }

  return sortedMonFirst.map((d) => SHORT_DAY_BY_INDEX[d]).join(", ");
}

// Ye helper multiple Tailwind class names ko safely merge karta hai. Input: string/falsy class args. Output: single space-separated className string.
export function cn(...classes: Array<string | undefined | false | null>): string {
  return classes.filter(Boolean).join(" ");
}

// Ye helper regex special characters ko escape karta hai taaki safe case-insensitive search queries chal sakein. Input: string. Output: escaped regex string.
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Ye helper "HH:MM" 24-hour time string ko midnight se total minutes me convert karta hai. Input: "HH:MM" string. Output: minutes number.
export function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

// Ye function numeric amount ko ₹ (Indian Rupee) format me dikhata hai. Input: amount number. Output: formatted ₹ string.
export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

// Ye function YYYY-MM-DD date string ko readable format (e.g. Tue, 1 Dec 2026) me convert karta hai. Input: dateStr string. Output: formatted date string.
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

// Ye function aaj ki date ko YYYY-MM-DD format me return karta hai past date validation ke liye. Input: koi nahi. Output: local YYYY-MM-DD string.
export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Ye function YYYY-MM-DD date string ka UTC weekday number (0=Sun..6=Sat) return karta hai. Input: dateStr "YYYY-MM-DD". Output: weekday number 0..6.
export function getWeekdayFromDateString(dateStr: string): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) return -1;
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

// Ye function client-side daily flight ke liye aane wali operating dates (next maxDays din tak) generate karta hai. Input: operatingDays, count, maxDays. Output: YYYY-MM-DD array.
export function getClientOperatingDates(
  operatingDays: number[],
  count = 60,
  maxDays = 60
): string[] {
  const validDays = new Set(operatingDays);
  if (validDays.size === 0) return [];

  const todayStr = getTodayDateString();
  const [y, m, d] = todayStr.split("-").map(Number);
  const dates: string[] = [];

  for (let offset = 0; offset < maxDays && dates.length < count; offset += 1) {
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    if (validDays.has(dt.getUTCDay())) {
      const yy = dt.getUTCFullYear();
      const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(dt.getUTCDate()).padStart(2, "0");
      dates.push(`${yy}-${mm}-${dd}`);
    }
  }

  return dates;
}

// Ye function 24-hour time string (e.g. "14:30") ko 12-hour AM/PM format me dikhata hai. Input: timeStr string. Output: "02:30 PM" format string.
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

// Ye function departure aur arrival time ke beech total duration minutes me calculate karta hai sorting ke liye. Input: departureTime aur arrivalTime. Output: total minutes number.
export function calculateDurationMinutes(
  departureTime: string,
  arrivalTime: string
): number {
  const [depH, depM] = departureTime.split(":").map(Number);
  const [arrH, arrM] = arrivalTime.split(":").map(Number);

  if (
    Number.isNaN(depH) ||
    Number.isNaN(depM) ||
    Number.isNaN(arrH) ||
    Number.isNaN(arrM)
  ) {
    return Number.MAX_SAFE_INTEGER;
  }

  const depMinutes = depH * 60 + depM;
  let arrMinutes = arrH * 60 + arrM;

  // Agar flight raat ke 12 baje cross kare to agle din ke 24 ghante add karte hain
  if (arrMinutes < depMinutes) {
    arrMinutes += 24 * 60;
  }

  return arrMinutes - depMinutes;
}

// Ye function departure aur arrival time ke beech ka duration "Xh Ym" format me return karta hai. Input: departureTime aur arrivalTime. Output: duration string.
export function calculateDuration(
  departureTime: string,
  arrivalTime: string
): string {
  const diff = calculateDurationMinutes(departureTime, arrivalTime);
  if (diff === Number.MAX_SAFE_INTEGER) {
    return "--";
  }

  const hours = Math.floor(diff / 60);
  const mins = diff % 60;

  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

// Ye function departure time ke hisaab se morning/afternoon/evening/night slot return karta hai. Input: timeStr "HH:MM". Output: TimeSlot union string.
export function getTimeSlot(timeStr: string): TimeSlot {
  const hour = Number(timeStr.split(":")[0]);
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}
