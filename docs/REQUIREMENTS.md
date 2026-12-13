# Requirements — Event Ticket Booking System (Incubyte TDD Kata)

Source: the assessment PDF ("TDD Kata: Event Ticket Booking System"). This file restates the
functional requirements as acceptance criteria and maps each one to the endpoint(s) and tests
that prove it. Bookings are confirmed immediately; online payment and email providers are out
of scope.

## 1. Functional requirements

The assessment requirements below are separate from the additional Gemini event-assistant
feature, which is listed as FR-4.

### FR-1 Authentication
- FR-1.1 Users can register with name, email, password → account stored with hashed password, role `USER`.
- FR-1.2 Users can log in with valid credentials → receive a JWT token.
- FR-1.3 Certain endpoints are protected: requests without a valid token are rejected.
- FR-1.4 Admin-only endpoints accept only users with role `ADMIN`.

### FR-2 Events
- FR-2.1 Admin adds an event with: unique ID, event code, name, venue, category
  (concert / conference / sports / theatre), date & time, ticket price, seats available.
- FR-2.2 Anyone authenticated can list **upcoming** events.
- FR-2.3 Anyone authenticated can search events by name, venue, category, date range or price range.
- FR-2.4 Admin updates an event's details.
- FR-2.5 Admin removes an event from public discovery without deleting its booking history.
- FR-2.6 Admin adds seats to an event; both capacity and availability increase.
- FR-2.7 Admin changes total capacity; booked tickets remain allocated and reductions below sold tickets are rejected.

### FR-3 Bookings
- FR-3.1 User books N tickets for an event; seats available decrease by N.
- FR-3.2 User views their own bookings (with event info).
- FR-3.3 User cancels their own booking; seats available increase by the ticket count.

### FR-4 Event discovery assistant (project extension)
- FR-4.1 An authenticated user can describe event preferences in bounded recent chat history.
- FR-4.2 The backend may use Gemini to interpret that history into structured filters; returned
  event results must come from the application's event API/database, not model-generated facts.
- FR-4.3 The assistant may present an optional booking proposal, but it must not create or
  modify a booking. The user must explicitly confirm, and the existing booking endpoint remains
  authoritative for availability and total price.
- FR-4.4 The API key remains server-side; assistant requests are validated and rate-limited.

## 2. Business rules (acceptance criteria)

| # | Rule | Acceptance criterion |
| --- | --- | --- |
| BR-1 | Unique event code | Creating or updating an event with a code that already exists → 409 `EVENT_CODE_EXISTS`, message names the code |
| BR-2 | Ticket count | `tickets` must be a whole number ≥ 1 and ≤ seats available; invalid → 422/409 with a clear message; **seats available must not change** |
| BR-3 | No past events | Booking an event whose `startAt` has passed → 409 `EVENT_ALREADY_STARTED` |
| BR-4 | Booking record | Every booking stores user, event, tickets, **total price = ticket price at booking time × tickets**, booking date/time, and status (`CONFIRMED`/`CANCELLED`) |
| BR-5 | Cancellation | Only the booking's owner can cancel (403 otherwise), only before the event starts (409), never twice (409); seats are returned |
| BR-6 | Event archival | Removing an event hides it from discovery and prevents updates/new bookings; existing booking history remains available |
| BR-7 | Capacity updates | `seatsAvailable` is recalculated from booked tickets; capacity cannot be reduced below confirmed tickets |

## 3. Traceability matrix

| Requirement | Endpoint(s) | Unit tests (services) | Integration tests (API) |
| --- | --- | --- | --- |
| FR-1.1 | POST `/api/auth/register` | `auth.service.test.ts` — creates USER, hash stored | `auth.api.test.ts` — 201 + no hash in response |
| FR-1.2 | POST `/api/auth/login` | valid login, wrong password, unknown email | 200 token / 401 cases |
| FR-1.3 | all protected routes | — | 401 without token, 401 malformed token |
| FR-1.4 | events mutations, add-seats | — | 403 `FORBIDDEN` for non-admin |
| FR-2.1 | POST `/api/events` | create + cents conversion + code normalization | 201 shape, duplicate code |
| FR-2.2 | GET `/api/events` | listUpcoming excludes past | upcoming only, excludes past |
| FR-2.3 | GET `/api/events/search` | name/category/price/date filters | search by name, venue, category, price range, date range |
| FR-2.4 / BR-7 | PUT `/api/events/:id` | update + code clash + capacity invariants | 200 update, 409 clash/below booked capacity, 404, 403 |
| FR-2.5 / BR-6 | DELETE `/api/events/:id` | archive + not found | 204 + removed from listing; booking history preserved; new booking rejected |
| FR-2.6 | POST `/api/events/:id/add-seats` | increments total & available | 200 +50, 422 invalid, 403 non-admin |
| FR-3.1 / BR-2 / BR-3 / BR-4 | POST `/api/events/:id/book` | happy path, 0/negative/fractional, over-capacity, past event, unknown id | 201 confirmed + seat decrement + snapshot price, 422, 409 `SOLD_OUT`, 409 `EVENT_ALREADY_STARTED`, 404, **race: no oversell** |
| FR-3.2 | GET `/api/bookings/me` | listByUser isolation | only own bookings with event summary |
| FR-3.3 / BR-5 | POST `/api/bookings/:id/cancel` | owner cancel restores seats, foreign cancel, double cancel, after start | 200 + seats returned, 403, 409 ×2 |
| FR-4.1–4.4 | POST `/api/assistant/chat` | `assistant.schema.test.ts`, `assistant.service.test.ts` (fake planner + in-memory events) | `assistant.api.test.ts` covers authentication, validation, and the unconfigured-provider response; automated tests do not call live Gemini |

## 4. Non-functional requirements (from the assessment's process guidelines)

- **NFR-1 TDD** — tests written against the rules above; Red → Green → Refactor; run `npm run test:unit` without a database and `npm run test:integration` against PostgreSQL.
- **NFR-2 Clean code** — SOLID layering (see ARCHITECTURE.md §2), strict TypeScript, ESLint + Prettier, documented decisions.
- **NFR-3 Git** — conventional commits, frequent small commits, AI co-author trailers where AI assisted.
- **NFR-4 AI transparency** — `prompts/` holds raw AI chat exports; README carries the "My AI Usage" section.
- **NFR-5 Real database** — PostgreSQL via `docker-compose.yml`, with migrations and integration tests.
- **NFR-6 UI framework** — the assessment specifies React and Tailwind. React is implemented, but
  the current frontend uses custom CSS and does not declare Tailwind; see
  [SUBMISSION_CHECKLIST.md](./SUBMISSION_CHECKLIST.md).

## 5. Evidence and submission status

The traceability table identifies implementation locations and test files; it is not a substitute
for fresh test output or a verified commit history. The raw prompt exports, final screenshots,
current test report, and completed personal AI reflection must be checked before submission.
Track those deliverables in [SUBMISSION_CHECKLIST.md](./SUBMISSION_CHECKLIST.md). Do not mark an
assessment process requirement complete based on documentation alone.
