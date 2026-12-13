# Testing and TDD

The backend uses Vitest. Business rules are tested with in-memory repository fakes, while API
integration tests exercise the real Express application and PostgreSQL. Assistant unit tests
use a fake planner and in-memory events; assistant API tests cover authentication, validation,
and the unconfigured-provider response. Automated tests do not call the live Gemini API. The
frontend uses Vitest to test its API boundary and a TypeScript/Vite production build.

## Test layers

| Layer | Location | What it verifies |
| --- | --- | --- |
| Unit | `backend/tests/unit/` | Services and schemas, using in-memory fakes where appropriate |
| Integration | `backend/tests/integration/` | HTTP behavior, auth, event and booking persistence; assistant auth, validation, and unconfigured-provider handling |
| Frontend | `frontend/src/**/*.test.ts` | Authenticated API requests, capacity update payloads, and server conflict propagation |
| Build and static checks | Backend and frontend package scripts | ESLint, TypeScript, Prisma schema, and frontend production compilation |
| Container smoke test | `.github/workflows/ci.yml` | Starts PostgreSQL and the API container and polls `/api/health` |

## Run locally

Backend unit tests and frontend tests do not require a database. PostgreSQL is required for API
integration tests. With the repository's Docker Compose configuration:

```powershell
if (!(Test-Path .\backend\.env)) {
  Copy-Item .\backend\.env.example .\backend\.env
}
docker compose --env-file backend\.env up -d db
docker compose --env-file backend\.env exec db createdb -U event event_ticket_booking_test
```

The second command is needed once per fresh database volume. If the test database already
exists, PostgreSQL reports that fact; do not drop or reset the development database to resolve
it.

Install backend dependencies and run the checks:

```powershell
Set-Location backend
npm ci
npm run lint
npm run typecheck
npm run build
npx prisma validate
npm run test:unit
npm run test:integration
npm run test:coverage
Set-Location ..
```

Coverage output is generated under `backend/coverage/` and is ignored by Git. Run the frontend
build separately:

```powershell
Set-Location frontend
npm ci
npm test
npm run build
Set-Location ..
```

## Database safety

`backend/tests/test-env.ts` points tests at the dedicated database
`event_ticket_booking_test`. The Vitest global setup runs Prisma `db push --force-reset` on that
database before each test run. **This destroys and recreates the schema in the configured test
database.** Never change the test URL to a development or production database, and never run the
test suite against valuable data.

The Docker Compose application database is named `event_ticket_booking`; the test database is
separate. Keep both names distinct. CI provisions a dedicated PostgreSQL service/database for
tests.

The idempotent demo seed creates 100 upcoming events. On Railway, demo events are only enabled
when `SEED_DEMO_EVENTS=true` is set in the staging environment; the seed script refuses this mode
in production. The API container runs this seed before startup only when the flag is enabled.
Remove the flag after the staging seed deployment so later restarts don't reseed. Production
seeding without that flag creates or retains only the configured admin.

## TDD workflow

For behavior changes:

1. Add a focused test that captures the acceptance criterion and confirm it fails.
2. Implement the smallest change that makes it pass.
3. Refactor while keeping the tests green.
4. Run the relevant focused suite, then the full backend suite and static checks when practical.
5. Keep commits small and descriptive so the development history supports the Red–Green–Refactor
   claim.

Tests demonstrate behavior but do not by themselves prove the commit history followed TDD.
Review the actual Git history before making that claim in a submission.

## Continuous integration

The workflow at `.github/workflows/ci.yml` runs on pushes to `main` and pull requests. It has
three validation jobs:

1. Backend: install, lint, typecheck, build, Prisma validation, DB-free unit tests, and PostgreSQL integration tests.
2. Container: build and start PostgreSQL/API, wait for the health endpoint, then stop containers.
3. Frontend: install dependencies, run API-boundary tests, and build the SPA.

The separate Railway workflow runs only after a successful `CI` workflow on `main`. It deploys
staging first, then targets the GitHub `production` environment. Configure required reviewers on
that environment before relying on its manual approval gate. Required Railway IDs and token setup
are documented in [Operations](./OPERATIONS.md).

No test count is fixed in this guide. Record the output of the final run you actually performed
when preparing the assessment test report.

See [TDD evidence](./TDD_EVIDENCE.md) for a behavior-to-test mapping, the recorded CI run, and
the limitation that the available commit history does not prove test-first chronology.
