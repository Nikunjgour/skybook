# SkyBook — Flight Ticket Booking App

**SkyBook** ek modern full-stack flight ticket booking web application hai jo Next.js (App Router), TypeScript (strict mode), Tailwind CSS, aur MongoDB (Mongoose) par bana hai. Isme koi payment gateway nahi hai — users transparent fare dekh kar directly seats book aur cancel kar sakte hain.

## Features

- **Authentication:** Signup, Login, Logout aur current user session (`/api/auth/*`) JWT httpOnly cookies (`jose`) aur `bcryptjs` password hashing ke saath.
- **Flight Search & Filters:** Origin, destination, date (past dates blocked), aur travelers ke basis par flight search; price, airline, departure time slots, aur duration/price/departure sorting.
- **Instant Seat Booking & Date-wise Availability:** Daily (recurring operating days) aur Special (one-time date) schedules ke saath har `travelDate` ke liye live seat availability calculation (`seatsTotal - confirmed bookings`), server-side `totalPrice`, aur unique booking code (`SKY` + 6 characters).
- **My Bookings & E-Ticket:** User-scoped bookings dashboard (`Confirmed` / `Cancelled` tabs), confirmation dialog ke saath booking cancellation (availability dynamically restore hoti hai), aur printable boarding-pass style E-Ticket view (`travelDate` ke saath).
- **Route Protection:** Middleware aur client auth guards unauthenticated users ko `/bookings` routes se `/login` par aur non-admin users ko `/admin` se `/` par redirect karte hain.
- **Admin Panel (`/admin`):**
  - Dashboard stats (total users, flights, bookings, booking value, today's bookings)
  - Flight CRUD (Daily vs Special schedule type, operating days Mon–Sun, date-wise seat occupancy, delete guard if confirmed bookings exist)
  - Flight seat occupancy & date-wise bookings view (`/admin/flights/[id]`)
  - Bookings management (filter/search, admin booking with `travelDate` for any active user, cancel booking)
  - User management (search, role toggle, block/unblock, user delete with booking cleanup, self/last-admin protection)

## Admin Setup & Credentials

`npm run seed` chalaane par `.env.local` ke `ADMIN_EMAIL` aur `ADMIN_PASSWORD` se pehla Admin account automatically database me create/update ho jata hai:

- **Default Seed Admin Email:** `admin@skybook.in`
- **Default Seed Admin Password:** `Admin@123456`
- **Admin URL:** `http://localhost:3000/admin` (login karne ke baad Navbar me **Admin Panel** link dikhta hai)

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Lucide Icons
- **Backend:** Next.js Route Handlers, MongoDB, Mongoose, Zod, `jose` (JWT), `bcryptjs`

## Folder Structure

```text
src/
  app/
    api/
      auth/ (signup, login, logout, me)
      flights/ (route.ts, [id]/route.ts)
      bookings/ (route.ts, [id]/route.ts)
    bookings/ (page.tsx, [id]/page.tsx)
    flights/ (page.tsx, [id]/page.tsx)
    login/page.tsx
    signup/page.tsx
    layout.tsx
    page.tsx
    not-found.tsx
  components/
    auth/ (LoginForm.tsx, SignupForm.tsx)
    bookings/ (BookingCard.tsx, BookingForm.tsx, TicketView.tsx)
    flights/ (FlightCard.tsx, FlightDetails.tsx, FlightFilters.tsx, SearchForm.tsx)
    layout/ (Navbar.tsx, Footer.tsx)
    ui/ (Badge.tsx, Button.tsx, Card.tsx, EmptyState.tsx, Input.tsx, Spinner.tsx)
  context/
    AuthContext.tsx
  lib/
    api-client.ts
    api-response.ts
    auth.ts
    db.ts
    flight-availability.ts
    utils.ts
    validations.ts
  models/
    Booking.ts
    Flight.ts
    User.ts
  types/
    index.ts
  middleware.ts
scripts/
  migrate-schedule.ts
  seed.ts
```

## Schedule Types & Date-wise Availability

- **Daily / Regular Flights (`scheduleType: "daily"`):** `operatingDays` (`0..6`, Sun–Sat) ke hisaab se har week operate hoti hain (koi fixed `date` nahi). Users flight details page par agle 60 din ki operating dates me se apni `travelDate` choose kar sakte hain.
- **Special Flights (`scheduleType: "special"`):** Ek specific `date` (`YYYY-MM-DD`) par chalti hain.
- **Date-wise Seat Calculation:** `src/lib/flight-availability.ts` har `(flightId, travelDate)` ke liye confirmed bookings sum karke `seatsTotal - bookedSeats` calculate karta hai, isliye ek date par seats book ya cancel hone se doosri date ki availability affect nahi hoti.

## Setup & Run Locally

1. **Dependencies install karein:**
   ```bash
   npm install
   ```

2. **Environment variables configure karein (`.env.local`):**
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/skybook
   JWT_SECRET=apna_32_plus_char_ka_random_secret
   ADMIN_EMAIL=admin@skybook.in
   ADMIN_PASSWORD=Admin@123456
   ```
   *(Template ke liye `.env.example` dekhein.)*

3. **Sample flights database me seed karein (48 flights, next 30 days):**
   ```bash
   npm run seed
   ```

4. **Development server chalayein:**
   ```bash
   npm run dev
   ```
   Browser me `http://localhost:3000` kholen.

## Available Scripts

- `npm run dev` — Development server start karein
- `npm run build` — Production build aur TypeScript check chalayein
- `npm run start` — Production server start karein
- `npm run lint` — ESLint check chalayein
- `npm run seed` — MongoDB me sample Daily/Special flights aur admin account seed karein
- `npm run migrate` — Legacy flights ko `"special"` schedule aur bookings me `travelDate` backfill karein
