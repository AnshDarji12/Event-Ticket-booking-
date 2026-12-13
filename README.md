# Event Ticket Booking System

A full-stack **Event Ticket Booking System** built for the Incubyte TDD kata.
The repository includes a Node.js/TypeScript REST API, PostgreSQL persistence, a responsive
React frontend, and an optional Gemini-powered event discovery assistant.

> Documentation hub: [docs/README.md](./docs/README.md) ·
> [API reference](./docs/API.md) · [Operations](./docs/OPERATIONS.md) ·
> [Testing](./docs/TESTING.md) · [TDD evidence](./docs/TDD_EVIDENCE.md) ·
> [Test report](./docs/TEST_REPORT.md) ·
> [Assessment checklist](./docs/SUBMISSION_CHECKLIST.md) ·
> [Architecture](./docs/ARCHITECTURE.md) ·
> [Project structure](./docs/PROJECT_STRUCTURE.md) ·
> [Requirements](./docs/REQUIREMENTS.md) ·
> [Editable architecture diagram](./docs/architecture.excalidraw) (open in Excalidraw)

## Project explanation

The API is the brain of the system: users register/log in (JWT), browse **upcoming** events,
search them by name / venue / category / date range / price range, book seats immediately, and
cancel eligible bookings. Booking totals are calculated from the selected ticket quantity and
the current ticket price; the system does not collect online payments or send email. Admins
manage events (create / update / archive) and add seats. Archived events retain booking history;
capacity changes preserve sold tickets and reject reductions below the number already booked. All
the assessment's business rules are enforced — unique event codes, ticket-count validation with
"seats must not change on error", no booking of past events, immutable price snapshots on
bookings, and owner-only / before-start / once-only cancellation with seat return.

- **Backend:** Node.js 20.19+, TypeScript 5 (strict), Express 5, Prisma ORM, PostgreSQL,
  JWT + bcrypt, Zod, pino — Vitest + Supertest for TDD.
- **Frontend:** React, TypeScript, Vite, Framer Motion, Tailwind CSS utilities, and responsive custom CSS.
- **Architecture:** layered (`routes → controllers → services → repositories → Prisma`) with
  repository **ports** so the whole business layer is unit-tested without I/O. Booking and
  cancellation run in transactions guarded by conditional updates — concurrent bookings can
  never oversell, and failed requests never change seat counts. Bookings are confirmed as soon
  as they are created.
- **Event assistant:** the Events page includes an optional Google Gemini assistant that turns
  natural-language requests into searches against the live event database. Event cards and
  availability come from the API, not model-generated data. A booking proposal displays its
  quantity and total and is only booked after the user presses **Confirm booking**; the existing
  booking service still validates seats and creates the booking.

## Architecture at a glance

The browser talks only to the REST API; it never connects directly to PostgreSQL. The API keeps
HTTP handling, business rules, and persistence in separate layers:

```mermaid
flowchart LR
    UI["Browser<br/>React + TypeScript SPA<br/>User and Admin screens"]
    PROXY["/api routing<br/>Vite in local development<br/>Nginx in container deployments"]
    MW["Express API boundary<br/>CORS · security headers · rate limits<br/>JWT/RBAC · Zod validation"]
    HTTP["Routes and controllers"]
    SVC["Core services<br/>Auth · Events · Bookings"]
    AS["AssistantService"]
    PORTS["Repository ports<br/>Prisma adapters"]
    DB[(PostgreSQL<br/>Users · Events · Bookings)]
    GEMINI["Google Gemini<br/>Structured intent only"]

    UI --> PROXY --> MW --> HTTP --> SVC --> PORTS --> DB
    HTTP --> AS
    AS <--> GEMINI
    AS -->|"Search via EventService"| SVC
```

### How a booking request works

1. The SPA sends a request to `/api`; Vite forwards it during local development, while Nginx
   forwards it in the container deployment.
2. The API authenticates the JWT, checks the user's role where required, and validates the input.
3. `BookingService` applies the booking rules. The repository performs the seat check, decrement,
   and booking creation atomically in PostgreSQL, preventing concurrent requests from overselling.
4. The API returns the confirmed booking and updated availability to the SPA. Bookings are
   immediate; this project does not process payments or send email.

The optional assistant follows a separate safe path: Gemini interprets the user's request into
structured intent, then the backend searches real events through `EventService`. Gemini does not
read the database or create bookings. The SPA must ask the user to confirm a proposal, then calls
the same booking endpoint used by the regular booking flow.

Locally, Docker Compose runs PostgreSQL and the API; the Vite development server runs separately.
In the container/Railway topology, Nginx serves the built SPA and proxies `/api` to the private API,
which connects to PostgreSQL. The API's business services depend on repository interfaces rather
than Express or Prisma, keeping business rules testable without HTTP or database I/O.

For the detailed layer responsibilities, data model, API contract, security decisions, and
editable diagram, see [Architecture](./docs/ARCHITECTURE.md) and
[architecture.excalidraw](./docs/architecture.excalidraw).

## Quick start (local Docker + frontend)

```powershell
# PowerShell: copy the template once; preserve any existing local settings.
if (!(Test-Path .\backend\.env)) { Copy-Item .\backend\.env.example .\backend\.env }
docker compose --env-file backend\.env up -d --build
```

Seed demo users and events from a second PowerShell terminal. The seed script runs on the host
because the production API image does not include the TypeScript development runner:

```powershell
Set-Location backend
npm ci
node --env-file=.env --import tsx prisma/seed.ts
Set-Location ..
```

Run the frontend in another terminal:

```powershell
Set-Location frontend
npm ci
npm run dev
Set-Location ..
```

Open <http://localhost:5173>. The Vite dev server proxies API calls to port 4000.

The local seed creates `user@eventbooking.test` / `User@12345` and an admin whose password is
the `SEED_ADMIN_PASSWORD` value (default `Admin@12345`). These credentials are for local
development only.

To enable the optional assistant, set `GEMINI_API_KEY` in `backend\.env` and recreate the API
container. The key stays server-side; never put it in `frontend` or `VITE_*` configuration.
`GEMINI_MODEL` defaults to `gemini-3.8-flash`. Verify current model availability, quotas, and
provider data-use terms before use; avoid sending sensitive information.

Verify the API:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

For environment variables, migrations, database safety, and troubleshooting, see the
[operations guide](./docs/OPERATIONS.md).

## Scripts

Run backend commands from `backend/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | dev server with watch (tsx) |
| `npm run test:unit` | DB-free backend unit tests |
| `npm run test:integration` | PostgreSQL API integration tests (dedicated test DB) |
| `npm test` | complete backend unit and integration test suite |
| `npm run test:coverage` | coverage report (text + HTML in `coverage/`) |
| `npm run lint` / `npm run typecheck` | ESLint / strict TypeScript check |
| `npm run build` | compile the backend TypeScript |
| `npx prisma validate` | validate the Prisma schema |

Run `npm test` and `npm run build` from `frontend/` for API-client tests and the production
TypeScript/Vite bundle.
See [Testing](./docs/TESTING.md) for the PostgreSQL test-database setup and safety warning.

## CI/CD

GitHub Actions runs backend quality gates, PostgreSQL API integration tests, container smoke
checks, frontend tests, and production builds. After all CI checks pass on `main`, the Railway
workflow deploys staging and then waits at the protected GitHub `production` environment. Follow
the [Operations guide](./docs/OPERATIONS.md) to add Railway service IDs, protected environment
secrets, and required production reviewers before enabling deployment.

## Testing (TDD)

- **Unit** (`tests/unit/`) — services and validation, with in-memory fakes where appropriate.
- **Integration** (`tests/integration/`) — Supertest against the real app + PostgreSQL, including booking, cancellation, and assistant routes.
- The test setup resets the dedicated `event_ticket_booking_test` database. Never point it at development or production data.
- Capture the actual final `npm test` and coverage output as the assessment's test evidence; do not rely on a historical count.

See [Testing](./docs/TESTING.md) for commands, TDD guidance, database safety, and CI coverage.
See [TDD evidence](./docs/TDD_EVIDENCE.md) for the behaviors covered by tests and the limits
of what the available commit history can establish.
See the [latest test report](./docs/TEST_REPORT.md) for the actual results and any checks still
blocked.

## Frontend

The frontend supports authentication, event discovery/search, immediate booking and cancellation,
and admin event management. It combines Tailwind utilities for responsive layout with custom CSS
for the branded visual design. See [frontend/README.md](./frontend/README.md) and the
[API reference](./docs/API.md) for implementation details.

## Application screenshots

These genuine screenshots were captured from the running local application with seeded demo data:

![Gather sign-in screen](./docs/screenshots/login.png)
![Event discovery with search and category filters](./docs/screenshots/events.png)
![Admin event studio dashboard](./docs/screenshots/admin.png)

Bookings are confirmed immediately, with ticket price × quantity saved as the booking total.
No payment or email provider credentials are needed. For a hosted deployment, set
`NODE_ENV=production` and configure secrets through the host's environment-variable manager.
Production startup enforces a strong JWT secret and HTTPS frontend/CORS origins.

The assistant sends bounded recent chat history to Google Gemini to interpret event preferences.
Provider terms and free-tier data handling may change. The API requires authentication, limits
requests, and does not let the model create bookings or write to the database. See the
[architecture](./docs/ARCHITECTURE.md) and [operations](./docs/OPERATIONS.md) guides.

## My AI Usage

> Complete this from your own records before submitting. Include every development tool and
> assessment-related session you actually used; the in-app Gemini feature is not automatically
> a development tool. Do not claim that exports are present until they are added to `prompts/`.

- **Tools used:** GitHub Copilot in VS Code only. The Gemini API is an in-app runtime feature,
  not a separate development tool used to author this project.
- **How I used it:** I used Copilot conversationally to plan and implement the system's backend,
  frontend, tests, Gemini assistant, and documentation. I reviewed the resulting changes and
  used the project test suites, type checks, builds, and browser checks to validate behavior.
- **Reflection:** Copilot helped me work through implementation and documentation. I checked and
  tested the user flows and UI, including the AI assistant integration, rather than relying on
  generated output alone. This reinforced the importance of verifying AI-assisted features in
  the running application.

See the [submission checklist](./docs/SUBMISSION_CHECKLIST.md) for the raw-history and evidence
requirements.

## Submission

Fresh repository for this kata. When done, submit either the public GitHub link or a bundle:

```bash
git commit -m "..."   # commit everything first
git bundle create <your-full-name>.bundle --all
git bundle verify <your-full-name>.bundle
```

Follow the [submission checklist](./docs/SUBMISSION_CHECKLIST.md) and the full
[documentation index](./docs/README.md) before delivery.

## License

Private assessment work — all rights reserved.
