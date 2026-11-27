# SkyBook — Flight Ticket Booking App

**SkyBook** is a full-stack flight ticket booking web application built with Next.js 16 (App Router), TypeScript (strict mode), Tailwind CSS, and MongoDB (Mongoose). There is no payment gateway — travelers can search flights, view transparent fares and live date-wise seat availability, and confirm or cancel bookings directly.

---

## Features

### User Features
- **Authentication:** Sign up, login, logout, and active session verification (`/api/auth/*`) using `jose` JWTs stored in `httpOnly` cookies (`sameSite=lax`, `secure` in production) and `bcryptjs` password hashing.
- **Flight Search & Filters:** Search by origin, destination, optional departure date (past dates blocked), and traveler count; filter and sort results by price range, airlines, departure time slots, duration, and price.
- **Daily & Special Flight Schedules:** Supports both recurring **Daily / Regular** flights (with weekday operating schedules) and **Special (One-time)** flights on specific dates.
- **Date-wise Seat Availability & Booking:** Live seat availability calculated dynamically per `(flightId, travelDate)`, transaction + mutex concurrency protection against overbooking, server-side `totalPrice` snapshot, and unique `SKY` + 6-character booking codes.
- **My Bookings & Printable E-Ticket:** Filter bookings by `All`, `Confirmed`, and `Cancelled`, view boarding-pass style E-Tickets (`/bookings/[id]`), and cancel bookings with automatic date-wise seat restoration.
- **AI Travel Assistant (Home Page):** Floating chat widget on `/` powered by `@google/genai` (2-step intent parsing + live database flight lookup/alternatives, SkyBook help FAQ, general travel guidance, IP rate limiting, and zero AI-driven booking/payment).

### Admin Features (`/admin`)
- **Dashboard Overview:** Live metrics for total users, total flights, confirmed/cancelled bookings, total confirmed booking value, UTC daily bookings count, and recent activity.
- **Flights CRUD (`Daily` / `Special`):** Create, edit, cancel, or delete flights with weekday operating checkboxes (`Mon–Sun` + quick presets), schedule-conflict protection against existing confirmed bookings, and seat-capacity guards.
- **Date-wise Seat Map (`/admin/flights/[id]`):** Pick any date to inspect total, booked, and available seats visually alongside that date's passenger bookings.
- **Bookings Management:** Search by booking code or passenger name, create bookings on behalf of active users for valid travel dates, and cancel bookings.
- **User Management:** Search/filter users, toggle `user` / `admin` roles, block/unblock accounts (blocked users cannot log in or use booking APIs), and delete accounts with self and last-admin protection.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, `src/proxy.ts`)
- **Language:** TypeScript (`strict: true`, zero `any`)
- **Styling:** Tailwind CSS v4 + Lucide React icons
- **Database & ODM:** MongoDB + Mongoose
- **Auth & Security:** `jose` JWT (`httpOnly` cookies), `bcryptjs`, Zod input validation
- **AI Assistant:** `@google/genai` (Google Gemini API, server-only)

---

## Folder Structure

```text
src/
  proxy.ts                    # Route protection for /bookings/* and /admin/*
  app/
    layout.tsx                # Root layout, fonts, AuthProvider, Navbar & Footer
    page.tsx                  # Home page with flight search & trending routes
    loading.tsx               # Global loading indicator
    error.tsx                 # Global error boundary
    not-found.tsx             # 404 page
    login/page.tsx            # Sign-in page
    signup/page.tsx           # Registration page
    flights/
      layout.tsx              # Flights metadata
      page.tsx                # Flight search results & filters
      [id]/
        layout.tsx            # Flight details metadata
        page.tsx              # Flight itinerary, daily date picker & booking form
    bookings/
      layout.tsx              # My Bookings metadata
      page.tsx                # User bookings dashboard & cancellation dialog
      [id]/
        layout.tsx            # E-Ticket metadata
        page.tsx              # Printable E-Ticket / booking confirmation view
    admin/
      layout.tsx              # Server-side DB admin verification & sidebar shell
      page.tsx                # Admin dashboard metrics & recent bookings
      flights/                # Flights CRUD & date-wise seat inspection
      bookings/               # Admin bookings management & create modal
      users/                  # User role, block & delete management
    api/
      auth/                   # signup, login, logout, me
      ai/chat/route.ts        # public AI Travel Assistant endpoint (rate-limited)
      flights/                # search & flight detail with date-wise seats
      bookings/               # user bookings list, create & cancel
      admin/                  # stats, flights, bookings & users admin APIs
  components/
    admin/                    # AdminSidebar, ConfirmDialog, DataTable, FlightForm, SeatMap, StatCard
    ai/                       # AiChatWidget, ChatFlightCard, ChatMessage
    auth/                     # LoginForm, SignupForm
    bookings/                 # BookingCard, BookingForm, TicketView
    flights/                  # FlightCard, FlightDetails, FlightFilters, SearchForm
    layout/                   # Navbar, Footer
    ui/                       # Badge, Button, Card, EmptyState, Input, Spinner
  context/
    AuthContext.tsx           # Global auth state & unauthorized handler
  lib/
    ai/
      flight-lookup.ts        # Grounded DB flight & alternative route lookup for AI
      gemini.ts               # Server-only @google/genai wrapper, timeout & model resolver
      prompts.ts              # Intent, grounded flight, general travel & FAQ prompts
      rate-limit.ts           # In-memory per-IP rate limiter (10 requests/minute)
    api-client.ts             # Typed fetch wrapper for client components
    api-response.ts           # Consistent JSON success/error response helpers
    auth.ts                   # JWT helpers, cookies, requireActiveUser & requireAdmin
    db.ts                     # Serverless-safe cached MongoDB connection + SRV resolver
    flight-availability.ts    # Date-wise seat calculation & safe booking reservation
    utils.ts                  # Date, currency (₹ / en-IN), schedule & regex helpers
    validations.ts            # Zod request validation schemas
  models/
    Booking.ts                # Booking Mongoose schema & atomic cancel helper
    Flight.ts                 # Flight Mongoose schema (daily / special schedules)
    User.ts                   # User Mongoose schema (role & block flags)
  types/
    index.ts                  # Shared TypeScript interfaces
scripts/
  migrate-schedule.ts         # Backfills legacy flights/bookings to schedule/travelDate format
  seed.ts                     # Seeds initial admin account and 48 daily/special flights
```

---

## Environment Variables

Copy `.env.example` to `.env` for local development. Never commit `.env` or real secrets to version control.

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB connection string (local MongoDB or MongoDB Atlas `mongodb+srv://...` URI) |
| `JWT_SECRET` | Yes | Strong random secret string (at least 32 characters) used to sign JWT session cookies |
| `ADMIN_EMAIL` | Seed only | Email address for the initial Admin user created by `npm run seed` |
| `ADMIN_PASSWORD` | Seed only | Password for the initial Admin user created by `npm run seed` |
| `GEMINI_API_KEY` | Optional | Server-only Google AI Studio API key for the Home page AI Travel Assistant |
| `GEMINI_MODEL` | Optional | Gemini model ID override (default `gemini-3.8-flash`, e.g., `gemini-3.5-flash-lite`) |

### Setting up `GEMINI_API_KEY` (AI Travel Assistant)

1. Open [Google AI Studio](https://aistudio.google.com/apikey), sign in with your Google account, and click **Create API key**.
2. Copy the generated key into your local `.env` file as `GEMINI_API_KEY=...` (optionally set `GEMINI_MODEL=gemini-3.5-flash-lite`).
3. If `GEMINI_API_KEY` is omitted, the rest of SkyBook works normally and the assistant shows a friendly unavailable message.

### How the AI Travel Assistant Works

- Rendered strictly on the Home page (`/`) via `AiChatWidget` and backed by `POST /api/ai/chat` (public, stateless, 10 requests/minute per IP, 15s Gemini timeout).
- **Step 1 (Intent Extraction):** Gemini parses the user's message into a Zod-validated JSON filter (`intent`, `from`, `to`, `date`, `maxPrice`).
- **Step 2 (Grounded Response):** For flight queries, SkyBook queries MongoDB via the same availability logic used by flight search (up to 5 bookable flights or nearby DB alternatives) and Gemini summarizes only those database records without inventing routes, prices, or seats. Matching cards link directly to `/flights/[id]?date=...`. For general questions or SkyBook help, Gemini answers in English or politely declines off-topic prompts.

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```

3. **Seed the database (Admin account + 48 sample Daily & Special flights):**
   ```bash
   npm run seed
   ```
   *(If upgrading an older database from before schedule types were added, run `npm run migrate` first.)*

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser, and access the admin dashboard at `/admin` using your seeded `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

---

## Available Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Run TypeScript checks and build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint across the repository |
| `npm run seed` | Seed Admin user and 48 Daily/Special flights using `.env` |
| `npm run migrate` | Backfill legacy flights and bookings to the date-wise schedule model |

---

## Deploying to GitHub & Vercel

1. **Verify Secrets Before Pushing to GitHub:**
   - Ensure `.env` is ignored (`git check-ignore -v .env`) and `git ls-files` only tracks `.env.example` (never `.env`).
   - Push the repository to GitHub:
     ```bash
     git push -u origin master
     ```

2. **Import Project into Vercel:**
   - Log in to [Vercel](https://vercel.com/), click **Add New → Project**, and import your GitHub repository.
   - Leave the framework preset as **Next.js** and root directory as `./`.

3. **Configure Environment Variables in Vercel:**
   - Note that `.env` is **not** uploaded to GitHub or Vercel.
   - Go to **Project Settings → Environment Variables** in Vercel and add:
     - `MONGODB_URI` (your MongoDB Atlas connection string)
     - `JWT_SECRET` (a strong 32+ character production secret)
     - `ADMIN_EMAIL` & `ADMIN_PASSWORD` (optional after seeding, required if you run seed from an environment using Vercel env vars)
     - `GEMINI_API_KEY` (required to enable the AI Travel Assistant in production)
     - `GEMINI_MODEL` (optional Gemini model override)

4. **Allow Serverless Access in MongoDB Atlas:**
   - In MongoDB Atlas, go to **Security → Network Access → Add IP Address**.
   - Allow access from anywhere (`0.0.0.0/0`) so Vercel's dynamic serverless functions can connect to your cluster.

5. **Deploy & Seed Production Database:**
   - Trigger **Deploy** in Vercel.
   - To populate your production Atlas database with flights and the admin user, set `MONGODB_URI`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` to your production values in `.env` locally (without committing) and run:
     ```bash
     npm run seed
     ```
   - Open your deployed Vercel URL, click **Login**, and sign in with your production admin credentials to manage flights and bookings at `/admin`.

> **Production Security Note:** Always generate a unique, high-entropy `JWT_SECRET` (32+ characters) and a strong `ADMIN_PASSWORD` for production — never reuse development credentials.
