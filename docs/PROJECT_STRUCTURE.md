# Project Directory Structure

Annotated map of the **Event Ticket Booking System** repository. The backend REST API and
React frontend support immediate booking without payment or email providers. The local Docker
workflow and CI configuration are documented separately; this map describes the files that
currently exist in the repository.

```
event-ticket-booking/
│
├── README.md                        ← project overview, local quick start, and AI-usage section
├── .gitignore                       ← ignores node_modules, dist, .env, *.db, coverage
├── docker-compose.yml               ← PostgreSQL + API service orchestration
├── .github/
│   └── workflows/ci.yml             ← backend tests, Docker smoke test, frontend build (push/PR)
│
├── docs/                            ← project documentation (SDLC "Design" phase artifacts)
│   ├── README.md                    ← documentation index and maintenance rules
│   ├── REQUIREMENTS.md              ← functional requirements + acceptance criteria + traceability
│   ├── ARCHITECTURE.md              ← layered design, API contract, SDLC mapping, tech decisions
│   ├── API.md                       ← endpoint contracts, validation, errors, and examples
│   ├── OPERATIONS.md                ← setup, environment, database lifecycle, and troubleshooting
│   ├── TESTING.md                   ← TDD, test database safety, commands, and CI
│   ├── PROJECT_STRUCTURE.md         ← this file — annotated directory tree
│   ├── SUBMISSION_CHECKLIST.md      ← assessment evidence and delivery checklist
│   └── architecture.excalidraw      ← editable architecture diagram (open in excalidraw.com / VS Code)
│
├── prompts/                         ← AI chat history exports (required by the assessment)
│   └── README.md                    ← where to drop raw tool exports before submission
│
├── backend/                         ★ the REST API
│   ├── package.json                 ← scripts: dev · build · test · lint · typecheck · prisma:* · seed
│   ├── tsconfig.json                ← strict TypeScript build config (src → dist)
│   ├── tsconfig.typecheck.json      ← no-emit typecheck incl. tests
│   ├── vitest.config.ts             ← test runner (global setup creates the test PostgreSQL schema)
│   ├── eslint.config.mjs            ← ESLint 9 flat config + typescript-eslint + Prettier
│   ├── .prettierrc.json             ← formatting rules
│   ├── .env.example                 ← every configuration variable, documented (copy to .env)
│   ├── .env                         ← local values (NEVER committed — gitignored)
│   ├── Dockerfile                   ← multi-stage build; runs `prisma migrate deploy` on boot
│   │
│   ├── prisma/
│   │   ├── schema.prisma            ← data model: User, Event, Booking
│   │   ├── migrations/…/migration.sql ← initial schema and forward migration history
│   │   ├── seed.ts                  ← demo accounts + 18 curated and 82 generated events
│   │   └── seed-events.ts           ← generates the additional 82 varied upcoming events
│   │
│   ├── src/                         ← application source (strict TypeScript)
│   │   ├── config/
│   │   │   └── env.ts               ← loads .env, validates all config with Zod (fail fast)
│   │   │
│   │   ├── domain/                  ← the inner layer: framework-free business vocabulary
│   │   │   ├── errors.ts            ← AppError taxonomy (422/401/403/404/409 → consistent JSON)
│   │   │   └── ports.ts             ← domain types + repository/security INTERFACES (DIP)
│   │   │
│   │   ├── schemas/                 ← request DTO validation (Zod) — the boundary guard
│   │   │   ├── auth.schema.ts       ← register / login
│   │   │   ├── event.schema.ts      ← create / update / list / search / add-seats
│   │   │   ├── booking.schema.ts    ← book tickets / id params
│   │   │   └── assistant.schema.ts  ← bounded chat history
│   │   │
│   │   ├── repositories/            ← Prisma implementations of the domain ports
│   │   │   ├── mappers.ts           ← DB row → domain object mapping (enums narrowed safely)
│   │   │   ├── prisma-user.repository.ts
│   │   │   ├── prisma-event.repository.ts
│   │   │   └── prisma-booking.repository.ts ← atomic booking, seat decrement, cancellation
│   │   │
│   │   ├── services/                ← business rules
│   │   │   ├── auth.service.ts      ← register / login (no user enumeration)
│   │   │   ├── event.service.ts     ← unique event code, pricing to cents, listing/search
│   │   │   ├── booking.service.ts   ← immediate confirmation, ticket rules, seat returns
│   │   │   ├── assistant.service.ts ← applies Gemini intent to database-backed event search
│   │   │   └── gemini-assistant.planner.ts ← server-side structured-intent integration
│   │   │
│   │   ├── api/                     ← the REST layer (HTTP concerns only)
│   │   │   ├── routes/
│   │   │   │   ├── index.ts         ← mounts /auth /events /bookings /assistant + /health
│   │   │   │   ├── auth.routes.ts
│   │   │   │   ├── event.routes.ts  ← exact assessment paths incl. /:id/book and /:id/add-seats
│   │   │   │   ├── booking.routes.ts
│   │   │   │   └── assistant.routes.ts ← authenticated, bounded, rate-limited chat endpoint
│   │   │   ├── controllers/         ← thin adapters: validated input → service → response
│   │   │   │   ├── auth.controller.ts
│   │   │   │   ├── event.controller.ts
│   │   │   │   ├── booking.controller.ts
│   │   │   │   └── assistant.controller.ts
│   │   │   ├── middlewares/
│   │   │   │   ├── authenticate.ts  ← verifies JWT; exports authenticate + authorize
│   │   │   │   ├── validate.ts      ← runs Zod schemas; 422 with per-field details
│   │   │   │   └── error-handlers.ts← 404 + central error middleware (envelope responses)
│   │   │   └── response-mappers.ts  ← domain → API JSON (money cents → decimal, no hashes)
│   │   │
│   │   ├── lib/                     ← infrastructure adapters
│   │   │   ├── jwt.ts               ← JwtTokenIssuer + verifyToken
│   │   │   ├── password.ts          ← BcryptPasswordHasher
│   │   │   ├── prisma.ts            ← single PrismaClient instance
│   │   │   └── logger.ts            ← pino (pretty in dev, JSON in prod)
│   │   │
│   │   ├── types/
│   │   │   └── express.d.ts         ← Request augmentation (req.user, req.validated)
│   │   ├── container.ts             ← composition root: wires ports → adapters → services
│   │   ├── app.ts                   ← Express app factory (middleware chain, no listen)
│   │   └── server.ts                ← process entrypoint: listen + graceful shutdown
│   │
│   └── tests/                       ← TDD suite (Vitest)
│       ├── test-env.ts              ← single source of test env values
│       ├── global-setup.ts          ← recreates the PostgreSQL test schema via `prisma db push`
│       ├── setup.ts                 ← applies env before any module import
│       ├── helpers/api.ts           ← DB reset + register/login/create-event helpers
│       ├── fakes/
│       │   └── in-memory-repos.ts   ← in-memory ports for pure unit tests (no I/O)
│       ├── unit/                    ← services and schemas, using fakes where appropriate
│       └── integration/             ← Supertest + PostgreSQL API tests
│
├── frontend/                        ★ responsive React SPA (see frontend/README.md)
│   ├── package.json                 ← React, React Router, Framer Motion, Vite
│   ├── vite.config.ts               ← dev proxy: /api → http://localhost:4000
│   └── src/
│       ├── api/client.ts            ← typed fetch client for the REST API
│       ├── context/AuthContext.tsx  ← JWT session state
│       ├── App.tsx                  ← protected routes, navigation, notifications
│       ├── pages/AuthPage.tsx       ← login and registration
│       ├── pages/EventsPage.tsx     ← discover, search, assistant, select quantity, book
│       ├── pages/BookingsPage.tsx   ← view and cancel confirmed bookings
│       ├── pages/AdminPage.tsx      ← create/edit/archive events, add seats
│       └── styles.css               ← responsive visual system and motion preferences
│
└── prompts/                         (see above)
```

## Where to make common changes

| Task | Files to touch (in order) |
| --- | --- |
| Add a new endpoint | `schemas/*.schema.ts` → `services/*.service.ts` → `api/controllers/` → `api/routes/` → add tests in `tests/` |
| Add an entity field | `prisma/schema.prisma` → `npx prisma migrate dev` → `repositories/mappers.ts` (+ port in `domain/ports.ts`) → `schemas/` → `api/response-mappers.ts` |
| Add a business rule | `services/*.service.ts` first (RED), then make it pass (GREEN), then refactor — commit each step |
| Change the database schema | `prisma/schema.prisma` → create/review a migration → update repositories and tests as needed |
| Swap the whole persistence layer | implement the ports in `domain/ports.ts` with a new adapter and rewire `container.ts` — services and tests keep working |

## Layering rules (keep the architecture clean)

1. **`api/` never imports Prisma or contains business rules** — it parses, delegates, responds.
2. **`services/` never imports Express or Prisma** — they depend on domain ports and service contracts.
3. **`repositories/` never makes business decisions** — only atomic persistence concerns (the seat-decrement transaction is the one sanctioned multi-table operation, documented in `ARCHITECTURE.md`).
4. Validation lives at the boundary (`schemas/`), domain invariants are re-checked in services (defense in depth).
5. Everything crosses layers through the interfaces in `domain/ports.ts` — that is what makes the unit tests fast and pure.
