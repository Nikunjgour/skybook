// Ye type logged-in ya API se mile user ki details ko define karta hai
export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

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
  date: string;
  price: number;
  seatsAvailable: number;
}

// Ye type booking ka current status batata hai
export type BookingStatus = "confirmed" | "cancelled";

// Ye type user ki ek flight booking aur populated flight data ko represent karta hai
export interface Booking {
  id: string;
  userId: string;
  flightId: string;
  passengerName: string;
  seats: number;
  seatLabel?: string;
  totalPrice: number;
  bookingCode?: string;
  status: BookingStatus;
  createdAt: string;
  flight?: Flight | null;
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
