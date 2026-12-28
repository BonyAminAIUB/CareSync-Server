# CareSync — Server (Express + MongoDB REST API)

Backend for **CareSync**, a next-generation telehealth and specialist care booking platform. It powers specialist discovery, double-booking-free slot management, Stripe Checkout payments (webhook-free verification), digital prescriptions, role-based dashboards, MongoDB aggregation analytics, and a Gemini-powered AI Health Assistant.

**Live URL:** `<add after deployment>`

## Tech Stack

- Node.js (ES Modules) + Express 5
- MongoDB native driver (shared database with BetterAuth on the client)
- BetterAuth remote JWKS verification (`jose`)
- Stripe Checkout (dynamic `price_data`, webhook-free verification)
- Google Gemini via `@google/genai` (server-side only) with keyword triage fallback
- Vercel serverless-ready (`vercel.json`)

## Architecture

```
caresync-server/
├── server.js                  # Boots DB + listener locally (not in production); exports app
├── vercel.json                # Routes all requests to server.js
├── scripts/seed.js            # Idempotent realistic seed (verifies all image URLs)
└── src/
    ├── app.js                 # CORS, JSON, health check, DB middleware, routes, 404 + error handler
    ├── config/                # db.js (shared DB name), stripe.js, indexes.js
    ├── middleware/            # databaseMiddleware, verifyToken, verifyRole, errorHandler
    ├── utils/helpers.js       # CLIENT_URL normalization, date/time/booking helpers
    └── module/
        ├── user/              # Profile + saved specialists (bookmarks)
        ├── department/        # Public departments + doctor counts
        ├── doctor/            # Compound search/filter/sort/pagination, reviews, operator profile
        ├── slot/              # Public availability + operator CRUD with overlap protection
        ├── appointment/       # Booking, cancellation, queue, attendance, status flow, prescriptions
        ├── payment/           # Stripe checkout session, verify-session, cancel/fail, history
        ├── analytics/         # Operator aggregation pipeline ($match/$group/$project/$facet)
        ├── admin/             # Verification, users, transactions, departments, support tickets, analytics
        ├── ai/                # Gemini triage + department detection + live specialists + fallback
        └── contact/           # Public support tickets
```

Each module follows the pattern **route** (HTTP + middleware) → **controller** (validation + responses) → **model** (MongoDB queries only).

## Environment Variables

Copy `.env.example` to `.env` and fill in values (never commit `.env`):

| Variable | Description |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string (shared with the client; DB name extracted or defaults to `caresync`) |
| `CLIENT_URL` | Client origin, e.g. `http://localhost:3000` (used for CORS, JWKS, Stripe redirects) |
| `PORT` | Local server port (default `8000`) |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_test_...` / live key) — server only |
| `GEMINI_API_KEY` | Gemini API key — server only |
| `GEMINI_MODEL` | Optional model override (defaults to `gemini-2.5-flash`) |

The shared database name is extracted from `MONGODB_URI` (or defaults to `caresync`) — matching the client's BetterAuth config so users, sessions, roles, and app data always align.

## Local Setup

```bash
npm install
npm run seed     # idempotent realistic data + image URL verification
npm run dev      # nodemon server.js on http://localhost:8000
```

Production start: `npm start`. Seed: `npm run seed`.

## Seed Credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@caresync.com` | `Admin@1234` |
| Doctor / Operator (Verified — Cardiology) | `dr.sarah@caresync.com` | `Doctor@1234` |
| Doctor / Operator (Verified — Neurology) | `dr.arjun@caresync.com` | `Doctor@1234` |
| Doctor / Operator (Pending verification) | `dr.nadia@caresync.com` | `Doctor@1234` |
| Patient | `patient@caresync.com` | `Patient@1234` |

Additional seeded patients (`tanjila`, `rakib`, `sakib`, `nasrin`, `mahmud` at `@caresync.com`) also use `Patient@1234`.

## Key Features & API Summary

| Area | Endpoints |
| --- | --- |
| Health | `GET /` |
| Departments | `GET /api/departments`, `GET /api/departments/:idOrSlug` |
| Doctors | `GET /api/doctors` (search, department, minFee, maxFee, location, mode, featured, sort, page, limit), `GET /api/doctors/featured`, `GET /api/doctors/:id`, `GET/POST /api/doctors/:id/reviews`, `GET/PUT /api/doctors/me` |
| Slots | `GET /api/slots?doctorId=&date=`, `GET /api/slots/mine`, `POST /api/slots`, `PUT /api/slots/:id`, `DELETE /api/slots/:id` |
| Appointments | `GET/POST /api/appointments`, `GET /api/appointments/:id`, `PATCH /api/appointments/:id/{cancel,attendance,status,consultation}` |
| Payments | `POST /api/payments/{create-checkout-session,verify-session,cancel,fail}`, `GET /api/payments/my` |
| Analytics | `GET /api/analytics/operator` (`verifyToken` + operator) |
| Admin | `GET /api/admin/{doctors,users,appointments,transactions,analytics,departments,contact}` + mutation routes (strictly `verifyToken` + `verifyAdmin`) |
| AI Assistant | `POST /api/ai/chat` (Gemini triage + department match + verified specialists + fallback; never a raw 500) |
| Contact | `POST /api/contact` |
| Users | `GET/PATCH /api/users/me`, `GET /api/users/bookmarks`, `POST/DELETE /api/users/bookmarks/:doctorId` |

### Technical Highlights

1. **Aggregation pipelines** — Operator and admin analytics use `$match`, `$group`, `$facet`, and `$project` for revenue, appointment counts, monthly volume/trend, average rating, users by role, and top specialties.
2. **Slot collision & double-booking prevention** — Overlapping slot windows are rejected with `409`. Booking/checkout checks active bookings and 15-minute `Pending` holds; a MongoDB partial unique index on `appointments.slotId` (for `Confirmed` / `In-Progress` / `Completed`) enforces it at database level. Paid sessions that lose a race are never double-booked and are flagged for refund review.
3. **Role-based authorization** — All protected routes use `verifyToken` (BetterAuth JWKS + live MongoDB user lookup, immediate suspension enforcement) plus `verifyRole` helpers (`401` unauthenticated, `403` wrong role).
4. **Compound search & pagination** — `GET /api/doctors` supports regex search across multiple fields, fee range, department, location, consultation mode, featured flag, five sort modes, and `page`/`limit` (`limit` max 50) with full pagination metadata.
5. **Stripe checkout** — Dynamic `price_data` in USD, complete metadata on both the session and PaymentIntent, no webhook needed (`verify-session` is idempotent), server-authoritative pricing, and safe cancel/fail handlers that never downgrade a paid booking.

## Deployment Checklist

- Set `MONGODB_URI`, `CLIENT_URL` (deployed client URL), `STRIPE_SECRET_KEY`, `GEMINI_API_KEY` on Vercel.
- Ensure the client's `NEXT_PUBLIC_SERVER_URL` points to the deployed server URL and `BETTER_AUTH_URL` / trusted origins match the deployed client URL.
- Run `npm run seed` once against the production database if demo data is desired.
