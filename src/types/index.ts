// Ye type system me user ka role define karta hai ("user" ya "admin")
export type UserRole = "user" | "admin";

// Ye type logged-in ya API se mile user ki details ko define karta hai
export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isBlocked: boolean;
  createdAt: string;
}

// Ye type flight ka operational status define karta hai
export type FlightStatus = "scheduled" | "cancelled";

// Ye type flight ke schedule mode ko define karta hai ("daily" recurring ya "special" one-time date)
export type FlightScheduleType = "daily" | "special";

// Ye type har flight ke data structure ko define karta hai
export interface Flight {
  id: string;
  airline: string;
  airlineCode: string;
  flightNumber: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  departureTime: string;
  arrivalTime: string;
  duration?: string;
  scheduleType: FlightScheduleType;
  operatingDays: number[];
  date?: string | null;
  displayDate?: string | null;
  price: number;
  seatsTotal: number;
  seatsAvailable: number;
  status?: FlightStatus;
}

// Ye type admin flights table me flight ke saath date-wise booked seats count bhi rakhta hai
export interface AdminFlight extends Flight {
  bookedSeats: number;
  status: FlightStatus;
}

// Ye type booking ka current status batata hai
export type BookingStatus = "confirmed" | "cancelled";

// Ye type user ki ek flight booking (specific travelDate ke saath) aur populated flight data ko represent karta hai
export interface Booking {
  id: string;
  userId: string;
  flightId: string;
  passengerName: string;
  travelDate: string;
  seats: number;
  totalPrice: number;
  bookingCode?: string;
  status: BookingStatus;
  createdAt: string;
  flight?: Flight | null;
  user?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

// Ye type admin dashboard stats API ke response data ko define karta hai
export interface AdminStats {
  totalUsers: number;
  totalFlights: number;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalBookingValue: number;
  todayBookings: number;
  recentBookings: Booking[];
}

// Ye type admin users management list me user + uski bookings count dikhane ke liye hai
export interface AdminUser extends User {
  bookingsCount: number;
}

// Ye type paginated API responses ke metadata ko define karta hai
export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Ye type home page ke popular destination cards ke liye use hota hai
export interface PopularDestination {
  city: string;
  code: string;
  fromCity: string;
  tagline: string;
  startingPrice: number;
  flightCount: number;
}

// Ye type flight departure time ke filter slots ko define karta hai
export type TimeSlot = "morning" | "afternoon" | "evening" | "night";

// Ye type flight search query parameters ke liye use hota hai
export interface FlightSearchParams {
  from?: string;
  to?: string;
  date?: string;
  passengers?: number;
}

// Ye type JWT token ke andar store hone wale authenticated user payload ko define karta hai
export interface AuthTokenPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
}

// Ye generic type successful API JSON response ke structure ko define karta hai
export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

// Ye type failed API JSON response ke structure ko define karta hai
export interface ApiErrorResponse {
  success: false;
  error: string;
}
