import type {
  AdminFlight,
  AdminStats,
  AdminUser,
  AiChatHistoryItem,
  AiChatResponsePayload,
  ApiErrorResponse,
  ApiSuccessResponse,
  Booking,
  Flight,
  FlightScheduleType,
  FlightStatus,
  PaginationMeta,
  User,
  UserRole,
} from "@/types";

interface ApiRequestOptions extends RequestInit {
  redirectOnUnauthorized?: boolean;
}

type UnauthorizedHandler = (returnUrl: string) => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

// Ye function global 401 unauthorized handler register karta hai taaki App Router se login redirect ho sake. Input: handler callback. Output: void.
export function registerUnauthorizedHandler(
  handler: UnauthorizedHandler | null
): void {
  unauthorizedHandler = handler;
}

// Ye custom error class API se aane wale status code aur error message ko store karti hai
export class ApiError extends Error {
  status: number;

  // Ye constructor HTTP status aur message set karta hai. Input: message string aur HTTP status code. Output: ApiError instance.
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Ye generic fetch wrapper saari API calls ke liye JSON parsing, error handling aur 401 redirect manage karta hai. Input: endpoint URL aur RequestInit options. Output: typed response data T.
export async function apiFetch<T>(
  url: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { redirectOnUnauthorized = true, headers, ...restOptions } = options;

  const response = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    ...restOptions,
  });

  if (
    response.status === 401 &&
    redirectOnUnauthorized &&
    typeof window !== "undefined"
  ) {
    const pathname = window.location.pathname;
    if (pathname !== "/login" && pathname !== "/signup" && unauthorizedHandler) {
      const returnUrl = `${pathname}${window.location.search}`;
      unauthorizedHandler(returnUrl);
    }
  }

  let parsedBody: ApiSuccessResponse<T> | ApiErrorResponse | null = null;
  try {
    parsedBody = (await response.json()) as
      | ApiSuccessResponse<T>
      | ApiErrorResponse;
  } catch {
    parsedBody = null;
  }

  if (!response.ok || !parsedBody || !parsedBody.success) {
    const errorMessage =
      parsedBody && !parsedBody.success
        ? parsedBody.error
        : "Unable to connect to the server. Please try again.";
    throw new ApiError(errorMessage, response.status);
  }

  return parsedBody.data;
}

// Ye function naya account banane ke liye POST /api/auth/signup call karta hai. Input: { name, email, password }. Output: { user }.
export function signupApi(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: User }> {
  return apiFetch<{ user: User }>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify(payload),
    redirectOnUnauthorized: false,
  });
}

// Ye function user login ke liye POST /api/auth/login call karta hai. Input: { email, password }. Output: { user }.
export function loginApi(payload: {
  email: string;
  password: string;
}): Promise<{ user: User }> {
  return apiFetch<{ user: User }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
    redirectOnUnauthorized: false,
  });
}

// Ye function session khatam karne ke liye POST /api/auth/logout call karta hai. Input: koi nahi. Output: { message }.
export function logoutApi(): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/api/auth/logout", {
    method: "POST",
    redirectOnUnauthorized: false,
  });
}

// Ye function current logged-in user fetch karne ke liye GET /api/auth/me call karta hai. Input: koi nahi. Output: { user }.
export function getMeApi(): Promise<{ user: User }> {
  return apiFetch<{ user: User }>("/api/auth/me", {
    method: "GET",
    redirectOnUnauthorized: false,
    cache: "no-store",
  });
}

// Ye function query filters ke saath GET /api/flights call karke flights list lata hai. Input: search filters object. Output: { flights }.
export function searchFlightsApi(params: {
  from?: string;
  to?: string;
  date?: string;
  airline?: string;
  minPrice?: number;
  maxPrice?: number;
}): Promise<{ flights: Flight[] }> {
  const query = new URLSearchParams();
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.date) query.set("date", params.date);
  if (params.airline) query.set("airline", params.airline);
  if (params.minPrice !== undefined) query.set("minPrice", String(params.minPrice));
  if (params.maxPrice !== undefined) query.set("maxPrice", String(params.maxPrice));

  const queryString = query.toString();
  return apiFetch<{ flights: Flight[] }>(
    queryString ? `/api/flights?${queryString}` : "/api/flights",
    {
      method: "GET",
      redirectOnUnauthorized: false,
      cache: "no-store",
    }
  );
}

// Ye function flight ID aur optional travel date ke basis par GET /api/flights/[id] se ek flight ki detail aur date-wise availability lata hai. Input: flight id aur optional date string. Output: { flight, runsOnSelectedDate }.
export function getFlightByIdApi(
  id: string,
  date?: string
): Promise<{ flight: Flight; runsOnSelectedDate: boolean }> {
  const qs = date ? `?date=${encodeURIComponent(date)}` : "";
  return apiFetch<{ flight: Flight; runsOnSelectedDate: boolean }>(
    `/api/flights/${encodeURIComponent(id)}${qs}`,
    {
      method: "GET",
      redirectOnUnauthorized: false,
      cache: "no-store",
    }
  );
}

// Ye function logged-in user ki saari bookings GET /api/bookings se fetch karta hai. Input: koi nahi. Output: { bookings }.
export function getBookingsApi(): Promise<{ bookings: Booking[] }> {
  return apiFetch<{ bookings: Booking[] }>("/api/bookings", {
    method: "GET",
    cache: "no-store",
  });
}

// Ye function ek single booking aur uski flight detail GET /api/bookings/[id] se lata hai. Input: booking id string. Output: { booking }.
export function getBookingByIdApi(id: string): Promise<{ booking: Booking }> {
  return apiFetch<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(id)}`,
    {
      method: "GET",
      cache: "no-store",
    }
  );
}

// Ye function nayi ticket book karne ke liye POST /api/bookings (travelDate ke saath) call karta hai. Input: { flightId, passengerName, travelDate, seats }. Output: { booking }.
export function createBookingApi(payload: {
  flightId: string;
  passengerName: string;
  travelDate: string;
  seats: number;
}): Promise<{ booking: Booking }> {
  return apiFetch<{ booking: Booking }>("/api/bookings", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Ye function booking cancel karne ke liye PATCH /api/bookings/[id] call karta hai. Input: booking id string. Output: { booking }.
export function cancelBookingApi(id: string): Promise<{ booking: Booking }> {
  return apiFetch<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
    }
  );
}

// --- Admin API Functions ---

// Ye function admin dashboard stats aur recent bookings GET /api/admin/stats se fetch karta hai. Input: koi nahi. Output: { stats }.
export function getAdminStatsApi(): Promise<{ stats: AdminStats }> {
  return apiFetch<{ stats: AdminStats }>("/api/admin/stats", {
    method: "GET",
    cache: "no-store",
  });
}

// Ye function admin flights table ke liye paginated/filtered flights GET /api/admin/flights se lata hai. Input: search, status, scheduleType, page, limit. Output: { flights, pagination }.
export function getAdminFlightsApi(params: {
  search?: string;
  status?: string;
  scheduleType?: string;
  page?: number;
  limit?: number;
}): Promise<{ flights: AdminFlight[]; pagination: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.status && params.status !== "all") query.set("status", params.status);
  if (params.scheduleType && params.scheduleType !== "all") {
    query.set("scheduleType", params.scheduleType);
  }
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));

  const qs = query.toString();
  return apiFetch<{ flights: AdminFlight[]; pagination: PaginationMeta }>(
    qs ? `/api/admin/flights?${qs}` : "/api/admin/flights",
    {
      method: "GET",
      cache: "no-store",
    }
  );
}

export interface AdminFlightPayload {
  airline: string;
  airlineCode?: string;
  flightNumber: string;
  from: string;
  fromCode?: string;
  to: string;
  toCode?: string;
  scheduleType: FlightScheduleType;
  operatingDays: number[];
  date?: string;
  departureTime: string;
  arrivalTime: string;
  price: number;
  seatsTotal: number;
  status?: FlightStatus;
}

// Ye function nayi Daily ya Special flight create karne ke liye POST /api/admin/flights call karta hai. Input: AdminFlightPayload. Output: { flight }.
export function createAdminFlightApi(
  payload: AdminFlightPayload
): Promise<{ flight: AdminFlight }> {
  return apiFetch<{ flight: AdminFlight }>("/api/admin/flights", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Ye function existing flight update karne ke liye PATCH /api/admin/flights/[id] call karta hai. Input: id aur partial AdminFlightPayload. Output: { flight }.
export function updateAdminFlightApi(
  id: string,
  payload: Partial<AdminFlightPayload>
): Promise<{ flight: AdminFlight }> {
  return apiFetch<{ flight: AdminFlight }>(
    `/api/admin/flights/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

// Ye function flight delete karne ke liye DELETE /api/admin/flights/[id] call karta hai. Input: flight id. Output: { message }.
export function deleteAdminFlightApi(id: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/api/admin/flights/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

// Ye function ek flight ki selected date par seats details aur us date ki bookings GET /api/admin/flights/[id] se fetch karta hai. Input: flight id aur optional date string. Output: { flight, selectedDate, runsOnSelectedDate, bookings }.
export function getAdminFlightDetailApi(
  id: string,
  date?: string
): Promise<{
  flight: AdminFlight;
  selectedDate: string;
  runsOnSelectedDate: boolean;
  bookings: Booking[];
}> {
  const qs = date ? `?date=${encodeURIComponent(date)}` : "";
  return apiFetch<{
    flight: AdminFlight;
    selectedDate: string;
    runsOnSelectedDate: boolean;
    bookings: Booking[];
  }>(`/api/admin/flights/${encodeURIComponent(id)}${qs}`, {
    method: "GET",
    cache: "no-store",
  });
}

// Ye function admin bookings table ke liye saari bookings filters aur pagination ke saath GET /api/admin/bookings se lata hai. Input: status, flightId, userId, search, page, limit. Output: { bookings, pagination }.
export function getAdminBookingsApi(params: {
  status?: string;
  flightId?: string;
  userId?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ bookings: Booking[]; pagination: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.status && params.status !== "all") query.set("status", params.status);
  if (params.flightId) query.set("flightId", params.flightId);
  if (params.userId) query.set("userId", params.userId);
  if (params.search) query.set("search", params.search);
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));

  const qs = query.toString();
  return apiFetch<{ bookings: Booking[]; pagination: PaginationMeta }>(
    qs ? `/api/admin/bookings?${qs}` : "/api/admin/bookings",
    {
      method: "GET",
      cache: "no-store",
    }
  );
}

// Ye function admin dwara kisi user ke liye specific travelDate par booking create karne ke liye POST /api/admin/bookings call karta hai. Input: { userId, flightId, passengerName, travelDate, seats }. Output: { booking }.
export function createAdminBookingApi(payload: {
  userId: string;
  flightId: string;
  passengerName: string;
  travelDate: string;
  seats: number;
}): Promise<{ booking: Booking }> {
  return apiFetch<{ booking: Booking }>("/api/admin/bookings", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Ye function admin dwara kisi bhi booking ko cancel karne ke liye PATCH /api/admin/bookings/[id] call karta hai. Input: booking id. Output: { booking }.
export function cancelAdminBookingApi(
  id: string
): Promise<{ booking: Booking }> {
  return apiFetch<{ booking: Booking }>(
    `/api/admin/bookings/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
    }
  );
}

// Ye function admin users management table ke liye paginated users GET /api/admin/users se fetch karta hai. Input: search, role, status, page, limit. Output: { users, pagination }.
export function getAdminUsersApi(params: {
  search?: string;
  role?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{ users: AdminUser[]; pagination: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.role && params.role !== "all") query.set("role", params.role);
  if (params.status && params.status !== "all") query.set("status", params.status);
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));

  const qs = query.toString();
  return apiFetch<{ users: AdminUser[]; pagination: PaginationMeta }>(
    qs ? `/api/admin/users?${qs}` : "/api/admin/users",
    {
      method: "GET",
      cache: "no-store",
    }
  );
}

// Ye function admin dwara user ka role ya block status update karne ke liye PATCH /api/admin/users/[id] call karta hai. Input: user id aur { role?, isBlocked? }. Output: { user }.
export function updateAdminUserApi(
  id: string,
  payload: { role?: UserRole; isBlocked?: boolean }
): Promise<{ user: User }> {
  return apiFetch<{ user: User }>(
    `/api/admin/users/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

// Ye function user delete karne ke liye DELETE /api/admin/users/[id] call karta hai. Input: user id. Output: { message }.
export function deleteAdminUserApi(id: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/api/admin/users/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

// --- AI Travel Assistant API ---

// Ye function AI chat assistant se jawab aur flight cards pane ke liye POST /api/ai/chat call karta hai. Input: message string aur history items. Output: AiChatResponsePayload.
export function sendAiChatApi(payload: {
  message: string;
  history: AiChatHistoryItem[];
}): Promise<AiChatResponsePayload> {
  return apiFetch<AiChatResponsePayload>("/api/ai/chat", {
    method: "POST",
    body: JSON.stringify(payload),
    redirectOnUnauthorized: false,
  });
}
