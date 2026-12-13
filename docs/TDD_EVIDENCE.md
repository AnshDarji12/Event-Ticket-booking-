# TDD and test evidence

This document maps implemented behavior to the tests and CI evidence available for the
submission. It is not a claim that the repository history proves every change followed a
test-first Red–Green–Refactor sequence.

## Behavior covered by tests

| Behavior | Evidence |
| --- | --- |
| Booking confirms tickets, snapshots the price, and decrements available seats | `backend/tests/unit/booking.service.test.ts`; `backend/tests/integration/bookings.api.test.ts` |
| Invalid ticket counts, past events, and insufficient capacity are rejected without overselling | `backend/tests/unit/booking.service.test.ts`; integration coverage includes invalid requests and a concurrent last-seat booking |
| Cancellation is limited to the booking owner, before the event starts, and only once; seats are returned | `backend/tests/unit/booking.service.test.ts`; `backend/tests/integration/bookings.api.test.ts` |
| Event creation, search, archive, and capacity changes preserve booking invariants | `backend/tests/unit/event.service.test.ts`; `backend/tests/integration/events.api.test.ts` |
| Frontend capacity updates send the expected payload and preserve server conflict errors | `frontend/src/api/client.test.ts` |

The test files contain executable examples for these behaviors. See [Testing](./TESTING.md) for
test layers, local commands, and the dedicated-database safety warning.

## Recorded execution evidence

- The [test report](./TEST_REPORT.md) records the local run dated 2026-12-13: 88 backend tests,
  2 frontend tests, backend coverage, lint/type checks, builds, Prisma validation, and local API
  health. It also records the manual staging smoke test.
- GitHub Actions run
  [49110576266](https://github.com/AnshDarji12/Event-Ticket-booking-/actions/runs/49110576266)
  passed on `main` after the workflow fix. The run covered backend checks and PostgreSQL
  integration tests, the Docker/API health smoke test, and frontend tests and build.

These results show that the tested behaviors pass in the recorded runs. A passing test run does
not establish when its tests were authored relative to the implementation.

## Focused TDD example added on this branch

This example demonstrates TDD for one new validation rule only: event-search queries reject a
minimum ticket price greater than the maximum, while equal bounds remain valid.

1. **Red — `c00ae73` (`test: reject reversed event search price ranges`)**: added
   `backend/tests/unit/event.schema.test.ts` before the validation rule. Running
   `npm run test:unit -- tests/unit/event.schema.test.ts` failed because the schema accepted
   `minPrice=100` with `maxPrice=99.99` (`expected true to be false`).
2. **Green — `d03c071` (`fix: reject reversed event search price ranges`)**: added a Zod
   cross-field refinement to `searchQuerySchema`. The same targeted command passed: 1 test passed.
3. **Refactor review**: reviewed the small predicate and kept it inline as the simplest
   implementation; no additional refactor or separate refactor commit was justified. After the
   implementation, `npm run test:unit` passed all 47 tests, and backend `npm run typecheck` and
   `npm run lint` passed.

This is honest Red/Green evidence for the price-range validation change. It does not prove that
the rest of the original project was developed test-first.

## Original feature-history limitation

The available feature history contains the main implementation in a broad feature commit, followed
by seed-data and documentation/styling commits. It does not contain a clear sequence of a failing
test, a minimal passing implementation, and a later refactor for each behavior. Therefore, the
original feature history must not be presented as proof of a distinct Red–Green–Refactor sequence.
The current tests and CI results are valid behavior and regression evidence, but they cannot
reconstruct missing historical test-first evidence.

For future changes, preserve evidence prospectively and do not rewrite or fabricate past history to
imply that TDD occurred.
