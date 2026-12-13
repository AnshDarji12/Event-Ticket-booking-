# Test Report

**Run date:** 2026-12-13

**Project branch:** `feat/enterprise-tdd-pipeline`

This report records checks run for the current submission state. A blocked check is not counted
as a pass.

## Results

| Area | Command / evidence | Result |
| --- | --- | --- |
| Backend unit tests | `npm run test:unit` in `backend/` | **Passed** — 6 test files, 46 tests |
| Backend lint | `npm run lint` in `backend/` | **Passed** |
| Backend type check | `npm run typecheck` in `backend/` | **Passed** |
| Backend build | `npm run build` in `backend/` | **Passed** |
| Prisma schema | `npx prisma validate` in `backend/` | **Passed** |
| Backend full suite / PostgreSQL integration | `npm test` in `backend/` | **Passed** — 10 test files, 88 tests, including integration tests against `event_ticket_booking_test` |
| Backend coverage | `npm run test:coverage` in `backend/` | **Passed** — 84.17% statements, 67.51% branches, 91.80% functions, 87.47% lines |
| Frontend tests | `npm test` in `frontend/` | **Passed** — 1 test file, 2 tests |
| Frontend production build | `npm run build` in `frontend/` | **Passed** — TypeScript and Vite production build, including Tailwind CSS |
| Local API health | `GET http://localhost:4000/api/health` | **Passed** — `ok` |
| Live staging admin UI | Manual browser smoke test on 2026-12-13 | **Passed** — searched, created, edited, added seats to, and archived a temporary event; the temporary event was removed afterward. |

## Notes

The first backend full-suite attempt could not connect to PostgreSQL because Docker was stopped.
After Docker was started, the full suite and coverage run both passed. The test log includes an
expected assistant-service-unconfigured response because no Gemini API key is configured for
tests; the corresponding test passes.

The backend runs also printed non-blocking warnings about Vitest's future native config loader and
Prisma's deprecated `package.json#prisma` configuration. These did not fail any check.

The current Git history has three commits and does not independently show a distinct
Red–Green–Refactor sequence. Treat the automated test results as behavior evidence, not proof of
the order in which tests and implementation were authored.
