# AGENTS.md

Instructions for AI coding agents (OpenCode) working on this repo.

## Project

**SkyBook** (working name): a flight ticket booking website.

Users can sign up / log in, search flights by origin and destination, see flight time, date and price, and book a ticket. **There is NO payment system.** The user just sees the price and confirms the booking.

## Tech Stack

- **Framework:** Next.js (App Router) + TypeScript (strict mode)
- **Styling:** Tailwind CSS
- **Database:** MongoDB with Mongoose
- **Auth:** JWT in httpOnly cookie (or NextAuth credentials; decide in Phase 2)
- **Password hashing:** bcryptjs
- **Validation:** zod

## Phases

Work happens in 3 phases. **Only do the current phase.** Do not jump ahead.

1. **Phase 1 – UI:** All pages and components with Tailwind, using dummy/mock data in `src/lib/mock-data.ts`. No database, no real API calls.
2. **Phase 2 – Database + Server:** MongoDB connection, Mongoose models, API route handlers, authentication, seed script.
3. **Phase 3 – Integration:** Replace mock data with real API calls, protect routes, test the full flow, fix bugs.
4. **Phase 4 – Admin Panel:** Role-based access (`role`, `isBlocked`), `requireAdmin()` DB guard, admin dashboard stats, flights CRUD + seat map, admin bookings & user management.

Current phase: **Phase 4 (Admin Panel) completed — All phases completed**.

## Pages / Routes

| Route | Purpose | Auth |
|---|---|---|
| `/` | Home with flight search form | Public |
| `/login` | Login | Public |
| `/signup` | Signup | Public |
| `/flights` | Search results (from, to, date) | Public |
| `/flights/[id]` | Flight details + book button | Login required to book |
| `/bookings` | My bookings list | Login required |
| `/bookings/[id]` | Booking confirmation / ticket view | Login required |

## Data Models (Phase 2)

- **User:** name, email (unique), passwordHash, role (`"user"` | `"admin"`), isBlocked, createdAt
- **Flight:** airline, flightNumber, from, to, departureTime, arrivalTime, scheduleType (`"daily"` | `"special"`), operatingDays (`number[]`), date (`string | null`), price, seatsTotal, status (`"scheduled"` | `"cancelled"`)
- **Booking:** userId, flightId, passengerName, travelDate (`YYYY-MM-DD`), seats, totalPrice, bookingCode, status (`confirmed` | `cancelled`), createdAt

## Schedule Types & Date-wise Availability

- Flights support `scheduleType`: `"daily"` (recurring via `operatingDays` `0..6`, no `date`) and `"special"` (single `date` `YYYY-MM-DD`).
- Availability is computed dynamically per `(flightId, travelDate)` in `src/lib/flight-availability.ts` (`seatsTotal - sum(confirmed bookings for that date)`), with MongoDB transaction + per-key mutex reservation in `createDateBookingSafely()`.
- Legacy flights/bookings can be backfilled via `npm run migrate` (`scripts/migrate-schedule.ts`).

## API Routes (Phase 2)

- `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/flights?from=&to=&date=`, `GET /api/flights/[id]`
- `POST /api/bookings`, `GET /api/bookings`, `PATCH /api/bookings/[id]` (cancel)
- `POST /api/ai/chat` (public Home page AI Travel Assistant, IP rate-limited)

## AI Travel Assistant

- Mounted only on `/` via `src/components/ai/*` (`AiChatWidget`, `ChatMessage`, `ChatFlightCard`).
- Server-only `@google/genai` integration in `src/lib/ai/*` (`gemini.ts`, `prompts.ts`, `flight-lookup.ts`, `rate-limit.ts`) and `src/app/api/ai/chat/route.ts`.
- Uses a 2-step flow: (1) Gemini JSON intent extraction validated with Zod, (2) grounded MongoDB flight/alternative lookup via `src/lib/flight-availability.ts` (never fabricating flights/prices/seats) or English travel/SkyBook FAQ reply. Does not store chat history in MongoDB or create bookings.

## Folder Structure

```
src/
  app/              # routes (App Router)
    api/            # route handlers
  components/       # reusable UI components
  lib/              # db.ts, auth.ts, utils, mock-data.ts
  models/           # Mongoose models
  types/            # shared TypeScript types
scripts/
  seed.ts           # seed flights
```

## Coding Rules

- TypeScript strict. **No `any`.** Define shared types in `src/types`.
- Use Server Components by default; add `"use client"` only when needed (forms, state, handlers).
- Tailwind only. No inline styles, no extra CSS libraries.
- Keep components small and reusable (Navbar, FlightCard, SearchForm, BookingCard, etc.).
- Mobile-first, responsive design. Clean, modern look.
- Every form and list needs loading, empty and error states.
- Validate all API input with zod. Return proper HTTP status codes and JSON errors.
- Never expose `passwordHash` or secrets in responses.
- Cache the MongoDB connection (avoid reconnecting on every request in dev).
- Secrets only in `.env`. Keep `.env.example` updated. Never commit real secrets.
- Do not add payment, email, or any feature not listed here unless asked.

## Environment Variables

```
MONGODB_URI=
JWT_SECRET=
GEMINI_API_KEY=
GEMINI_MODEL=
```

## Commands

```
npm run dev      # start dev server
npm run build    # production build
npm run lint     # lint
npx tsx scripts/seed.ts   # seed flights (Phase 2)
```

## Working Style for the Agent

- Follow the current phase strictly; ask before changing scope.
- Prefer one unified implementation per task over many scattered pieces.
- After changes, make sure `npm run build` and `npm run lint` pass.
- Keep explanations short; list files created/changed at the end.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
