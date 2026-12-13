# Architecture — Event Ticket Booking System

Companion files: [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md) (directory map),
[REQUIREMENTS.md](./REQUIREMENTS.md) (requirements + traceability),
[API.md](./API.md) (HTTP contract), [OPERATIONS.md](./OPERATIONS.md) (runbook),
[TESTING.md](./TESTING.md) (quality workflow),
[architecture.excalidraw](./architecture.excalidraw) (editable diagram).

## 1. Overview

The product pairs a React + TypeScript SPA (Vite, Framer Motion) with a **layered REST API**
built with Node.js + TypeScript (strict) on Express 5. PostgreSQL is the application database.
Bookings are confirmed immediately; online payment and email providers are out of scope. The
authenticated event assistant uses Gemini only to interpret chat into structured intent.
Each layer has one responsibility and talks to the next only through well-defined seams:

```
Client → middleware → routes → controllers → Event/Booking services → repositories → PostgreSQL
                                             └─ AssistantService ↔ Gemini planner (intent only)
                                                    └─ EventService search(filters)
```

**Dependency rule:** source dependencies point inward. `services/` and `domain/` never import
Express or Prisma; the persistence engine is an implementation detail behind the interfaces in
`domain/ports.ts`. Swapping the database or ORM touches only the
repository adapters and `container.ts` — the composition root.

```mermaid
flowchart LR
    C[Clients<br/>React SPA · Admin UI · assistant chat] --> MW[Middleware<br/>helmet · CORS · rate-limit<br/>JSON · request logger]
    MW --> AUTH[authenticate JWT<br/>authorize ADMIN<br/>validate Zod]
    AUTH --> R[Routes] --> CT[Controllers]
    CT --> ES[EventService] --> RP[Repositories<br/>ports + Prisma adapters] --> DB[(PostgreSQL)]
    CT --> BS[BookingService] --> RP
    CT --> AS[AssistantService]
    AS <--> GP[Gemini planner<br/>external API · structured intent]
    AS --> ES

    ES -. throws AppError .-> EH[Central error handler<br/>→ success/error JSON]
    BS -. throws AppError .-> EH
    AS -. throws AppError .-> EH
    EH --> C
```

## 2. Layers and responsibilities

| Layer | Folder | Responsibility | Must NOT do |
| --- | --- | --- | --- |
| HTTP | `src/api/routes`, `controllers`, `middlewares` | routing, authn/authz, validation, response shaping | business rules, direct DB access |
| Domain | `src/domain` | types, error taxonomy, repository **ports** | framework imports |
| Business | `src/services` | every assessment rule (below), units are pure | Express/Prisma imports |
| Persistence | `src/repositories`, `src/lib/prisma.ts` | row mapping, atomic transactions | business decisions |
| Composition | `src/container.ts` | wire concrete adapters into services/controllers | — |

**Why class-based services with injected ports?** Constructor injection (DIP in SOLID) makes each
service unit-testable with plain in-memory fakes — no DB, no HTTP. The whole rule set of the
assessment is covered by fast pure tests, plus a supertest suite that exercises the real wiring.

## 3. Request lifecycle (example: booking tickets)

1. `POST /api/events/:id/book { tickets: 3 }` hits `event.routes.ts`.
2. `authenticate` verifies the Bearer JWT → `req.user = { sub, email, role }`.
3. `validate({ params: idParamSchema, body: bookTicketsSchema })` parses input; failures → **422** with per-field details.
4. `BookingController.book` reads validated data + `getAuthUser(req)` and calls `BookingService.book`.
5. `BookingService` re-checks domain invariants and `BookingRepository` atomically decrements available seats and creates a `CONFIRMED` booking with a price snapshot.
6. The API returns the confirmed booking and updated event availability immediately. No online payment or email is processed.
7. An eligible cancellation marks the booking `CANCELLED` and returns its seats in a transaction.

**Assistant event-discovery flow**

1. An authenticated user sends `POST /api/assistant/chat` with at most 10 recent messages and 5,000 total characters.
2. `AssistantService` calls the server-side Gemini planner, which returns structured search filters and optional booking intent; the backend API key is never sent to the browser.
3. `AssistantService` uses `EventService` to search current upcoming events in PostgreSQL. Gemini does not query the database or create bookings.
4. If the intent and a single available event support a proposal, the SPA presents the event, quantity, and total for explicit user confirmation.
5. Only after confirmation does the SPA call the existing booking endpoint. `BookingService` revalidates availability and price and creates the booking transactionally.

## 4. API contract (assessment paths, plus `/api/health`)

Envelope: success → `{ success: true, data }`; failure → `{ success: false, error: { code, message, details? } }`.

| Method & path | Auth | Request | Success | Notable errors |
| --- | --- | --- | --- | --- |
| POST `/api/auth/register` | — | `{ name, email, password }` | 201 `{ user, token }` | 409 `EMAIL_ALREADY_EXISTS` · 422 validation |
| POST `/api/auth/login` | — | `{ email, password }` | 200 `{ user, token }` | 401 `UNAUTHORIZED` (same error for unknown email / wrong password) |
| POST `/api/events` | ADMIN | `{ eventCode, name, venue, category, startAt, price, seatsTotal }` | 201 `{ event }` | 409 `EVENT_CODE_EXISTS` · 422 · 401/403 |
| GET `/api/events` | user | `?page&limit` | 200 `{ items, page, limit, total }` — upcoming only, sorted by date | 401 |
| GET `/api/events/search` | user | `?name&venue&category&from&to&minPrice&maxPrice&page&limit` | 200 paged (upcoming only) | 422 invalid filters |
| PUT `/api/events/:id` | ADMIN | partial event body | 200 `{ event }`; capacity preserves booked seats | 404 `EVENT_NOT_FOUND` · 409 `EVENT_CODE_EXISTS` / `CAPACITY_BELOW_BOOKED` / `EVENT_ARCHIVED` |
| DELETE `/api/events/:id` | ADMIN | — | 204; archives the event and preserves booking history | 404 |
| POST `/api/events/:id/book` | user | `{ tickets }` | 201 `{ booking, event }` (`CONFIRMED`, seats decremented) | 409 `SOLD_OUT` / `EVENT_ALREADY_STARTED` / `EVENT_ARCHIVED` · 422 · 404 |
| POST `/api/events/:id/add-seats` | ADMIN | `{ seats }` | 200 `{ event }` (total **and** available increase) | 404 · 422 |
| GET `/api/bookings/me` | user | — | 200 `{ items }` with event summaries | 401 |
| POST `/api/bookings/:id/cancel` | user | — | 200 `{ booking, event }` | 403 not owner · 409 `ALREADY_CANCELLED` / `EVENT_ALREADY_STARTED` · 404 |
| POST `/api/assistant/chat` | user | `{ messages }` (max 10; max 5,000 chars total) | 200 `{ reply, events, bookingProposal }` | 422 invalid history · 429 rate limited · 503 assistant unavailable |
| GET `/api/health` | — | — | 200 `{ status: 'ok' }` | — |

Status-code policy: **400** malformed JSON · **401** missing/invalid token · **403** wrong role/owner ·
**404** missing resource/route · **409** state conflicts (duplicate code, sold out, started, cancelled) ·
**422** validation failures with `details[].field` · **429** rate limited · **500** unexpected ·
**503** assistant unavailable. Production errors do not expose internal details.

## 5. Business rules → enforcement → tests

| Rule (assessment) | Enforced in | Proven by |
| --- | --- | --- |
| Unique event code (create & update rejected with clear error) | `EventService.create/update` + DB unique index | unit + integration (409 `EVENT_CODE_EXISTS`) |
| Event removal preserves booking history; archived events stay out of discovery and cannot be booked | `EventService.delete`, `EventRepository.archive`, active-event booking predicate, restrictive booking FK | unit + API integration |
| Capacity changes preserve sold tickets, reject capacity below confirmed tickets, and recalculate availability | transactional `PrismaEventRepository.update` with optimistic inventory guard | unit + PostgreSQL API integration |
| Tickets: whole number ≥ 1, ≤ seats available; seats decrement only for a valid request | `bookTicketsSchema` (422), `BookingService.book` and transactional conditional decrement | unit + integration, including concurrent attempt for last seats |
| Booking: confirm immediately and snapshot the selected quantity at the current ticket price | `BookingService.book` + atomic repository operation | booking API integration tests |
| Cancellation: owner only, only before start, never twice, seats returned | `BookingService.cancel` + conditional status flip | unit + integration |

## 6. Data model

- **User** — id (uuid), name, email (unique), passwordHash (bcrypt), role (`USER`/`ADMIN`), timestamps.
- **Event** — id, **eventCode (unique business key)**, name, venue, category (`CONCERT`/`CONFERENCE`/`SPORTS`/`THEATRE`), `startAt`, `priceCents`, `seatsTotal`, `seatsAvailable`, nullable `archivedAt`, timestamps; indexes on `startAt`, `category`, and active-event discovery; normalized `nameLower`/`venueLower` columns for portable case-insensitive search.
- **Booking** — id, userId, eventId, tickets, `totalPriceCents` (immutable snapshot), status (`CONFIRMED`/`CANCELLED`), `bookedAt`, and nullable `cancelledAt`; user FK cascades, event FK restricts deletion to preserve booking history; indexes on both FKs.

```mermaid
erDiagram
    User ||--o{ Booking : creates
    Event ||--o{ Booking : receives
    User {
        string id PK
        string email UK
        string passwordHash
        string role
    }
    Event {
        string id PK
        string eventCode UK
        datetime startAt
        int priceCents
        int seatsTotal
        int seatsAvailable
        datetime archivedAt
    }
    Booking {
        string id PK
        string userId FK
        string eventId FK
        int tickets
        int totalPriceCents
        string status
        datetime bookedAt
        datetime cancelledAt
    }
```

**Money** is stored as integer cents everywhere (`priceCents`, `totalPriceCents`) — exact integer
math, no floating-point drift. The API converts a decimal amount such as `49.99` to `4999` cents
on input and converts cents back to a decimal on output. **Enums** are stored as strings and
narrowed by type-safe mappers and validated at the API boundary.

**Admins** are created by the seed script (`npm run seed`, credentials from `SEED_ADMIN_*`) —
public registration always yields `USER`; that keeps the auth surface small and explicit.

## 7. SDLC mapping

| Phase | Where in this repo |
| --- | --- |
| 1 · Requirements | `docs/REQUIREMENTS.md` (user stories + acceptance criteria + traceability matrix) |
| 2 · Design | `docs/ARCHITECTURE.md` (this file) + `docs/architecture.excalidraw` + Prisma schema |
| 3 · Implementation | strict TypeScript, SOLID layering, conventional commits (`feat: …`), AI co-author trailers |
| 4 · Testing (TDD) | Red → Green → Refactor; DB-free backend unit tests, PostgreSQL integration tests, and frontend API-boundary tests |
| 5 · Deployment | API/frontend Dockerfiles, local `docker-compose.yml`, GitHub Actions CI and Railway staging/approval-gated production workflow |
| 6 · Maintenance | ESLint + Prettier, typecheck in CI, structured logs, error taxonomy, `.env.example`, documented trade-offs |

## 8. Security

- Passwords: bcrypt (configurable rounds), hashes never leave the service layer (mappers exclude them).
- JWT: HMAC-signed, 1-day expiry, `issuer` checked on verify; stateless — role changes take effect at token expiry (documented trade-off; fine for this scope, refresh tokens listed as a roadmap item).
- RBAC: `authorize('ADMIN')` on mutating event routes; booking ownership checked in the service.
- Transport/headers: helmet, CORS allow-list via `CORS_ORIGIN`, express-rate-limit (100 req / 15 min by default).
- Assistant: authenticated, limited to 12 requests/minute, and accepts only bounded recent chat history. `GEMINI_API_KEY` stays server-side; Gemini returns intent only, while event results come from PostgreSQL and bookings require explicit user confirmation through the existing API. Free-tier requests are subject to Google's data-use terms; users should not include sensitive information.
- Browser session: the SPA stores its JWT in localStorage. This is a deliberate simple session model, not an HttpOnly-cookie design; review XSS exposure and session expiry requirements before a public deployment.
- No secrets in code: `.env` is gitignored; production requires a ≥32-character JWT secret and HTTPS frontend/CORS origins. Store production secrets in the hosting provider's secret manager.

## 9. Roadmap (next phases)

1. OpenAPI (swagger-ui) generated from the Zod schemas.
2. Refresh tokens, server-side logout, and email verification.
3. Booking idempotency keys and a waitlist for sold-out events.
4. Production deployment and operations (provider-neutral secrets, backups, monitoring, recovery).
