# REST API reference

This document describes the HTTP interface implemented by the Express API. The route schemas
and controllers under `backend/src/` remain authoritative if behavior changes.

## API conventions

- Local base URL: `http://localhost:4000/api`
- Request and response bodies use JSON unless a response is `204 No Content`.
- Protected routes require `Authorization: Bearer <JWT>`.
- Event and booking routes require an authenticated account. Event mutations and adding seats
  additionally require the `ADMIN` role.
- Prices in requests and responses are decimal currency amounts (for example `49.99`). The
  database stores integer cents.
- Dates are ISO-8601 values. Event timestamps are returned in UTC with a `Z` suffix.
- Successful JSON responses use `{ "success": true, "data": ... }`. Errors use
  `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] } }`.
- `DELETE /api/events/:id` archives the event and returns `204` with no body. Booking history
  remains available; archived events are hidden from discovery and cannot be booked or edited.

### Common errors

| Status | Meaning |
| --- | --- |
| `400 INVALID_JSON` | The request body is malformed JSON. |
| `401 UNAUTHORIZED` | The bearer token is missing, invalid, or expired. |
| `403 FORBIDDEN` | The account lacks the required role or does not own the booking. |
| `404` | The route or requested resource does not exist. |
| `409` | A state conflict, such as a duplicate event code, sold-out or archived event, capacity below booked tickets, event already started, or already-cancelled booking. |
| `422 VALIDATION_ERROR` | A body, path parameter, or query parameter failed schema validation. `error.details` identifies fields and messages. |
| `429 RATE_LIMITED` | The request limit was exceeded. |
| `500 INTERNAL_ERROR` | An unexpected server error. Production responses do not expose internal details. |
| `503` | The optional assistant could not process a request or is not configured. |

## Authentication

| Method and path | Access | Body | Success |
| --- | --- | --- | --- |
| `POST /auth/register` | Public | `{ "name": "...", "email": "...", "password": "..." }` | `201`; `{ user, token }` |
| `POST /auth/login` | Public | `{ "email": "...", "password": "..." }` | `200`; `{ user, token }` |

Registration trims the name and normalizes email to lowercase. Names must be 2–80 characters;
passwords must be 8–72 characters. Public registration always creates a `USER`. Admin accounts
are provisioned by the seed process, not by a public role field.

The `user` response includes the user ID, name, email, and role; it never includes the password
hash. Login uses the same unauthorized response for an unknown account and an incorrect
password.

## Events

| Method and path | Access | Request | Success |
| --- | --- | --- | --- |
| `GET /events` | Authenticated | Optional `page`, `limit` | `200`; `{ items, page, limit, total }` |
| `GET /events/search` | Authenticated | Optional filters and pagination | `200`; `{ items, page, limit, total }` |
| `POST /events` | Admin | Event object | `201`; `{ event }` |
| `PUT /events/:id` | Admin | Partial event object | `200`; `{ event }`; capacity changes preserve booked tickets |
| `DELETE /events/:id` | Admin | — | `204`; archives without deleting booking history |
| `POST /events/:id/add-seats` | Admin | `{ "seats": 50 }` | `200`; `{ event }` |

An event object accepted by `POST /events` is:

```json
{
  "eventCode": "EVT-CONC-101",
  "name": "Summer Concert",
  "venue": "City Arena",
  "category": "CONCERT",
  "startAt": "2030-07-14T19:00:00.000Z",
  "price": 49.99,
  "seatsTotal": 500
}
```

`eventCode` must be 3–20 characters containing letters, digits, hyphens, or underscores and
must be unique. `name` and `venue` must each be 3–120 characters. Categories are `CONCERT`,
`CONFERENCE`, `SPORTS`, or `THEATRE` (case-insensitive at the boundary). `price` must be a
non-negative number with at most two decimal places. `seatsTotal` must be an integer of at least
1. The admin add-seats request requires an integer `seats` value of at least 1.
When `seatsTotal` is changed, the API preserves already-booked tickets and recalculates
`seatsAvailable`. A reduction below the booked quantity fails with `409 CAPACITY_BELOW_BOOKED`.

The list endpoint returns upcoming events only. `page` defaults to `1`; `limit` defaults to
`20` and must be from `1` to `100`.

Search accepts any combination of:

| Query parameter | Meaning |
| --- | --- |
| `name` | Event name text |
| `venue` | Venue text |
| `category` | One of the event categories |
| `from`, `to` | Date/time range |
| `minPrice`, `maxPrice` | Inclusive decimal price bounds |
| `page`, `limit` | Pagination, with the same defaults and bounds as the list endpoint |

Search also returns upcoming events only. Empty optional text/date/price query values are
treated as omitted; malformed values and invalid price bounds are rejected.

An event response includes `id`, `eventCode`, `name`, `venue`, `category`, `startAt`, `price`,
`seatsTotal`, `seatsAvailable`, `isSoldOut`, and `isPast`.

## Bookings

| Method and path | Access | Request | Success |
| --- | --- | --- | --- |
| `POST /events/:id/book` | Authenticated | `{ "tickets": 2 }` | `201`; `{ booking, event }` |
| `GET /bookings/me` | Authenticated | — | `200`; `{ items }` |
| `POST /bookings/:id/cancel` | Booking owner | — | `200`; `{ booking, event }` |

`tickets` must be an integer of at least 1. A successful booking immediately reserves seats
and stores a snapshot of the ticket price multiplied by the quantity. No payment is taken.
Requests for past events, unavailable quantities, or nonexistent IDs fail without silently
changing availability.

Cancellation is allowed only for the booking owner, before the event starts, and once. A
successful cancellation marks the booking `CANCELLED` and returns its seats. Booking responses
include `id`, `userId`, `eventId`, `tickets`, `totalPrice`, `status`, `bookedAt`, and
`cancelledAt`; the `GET /bookings/me` result also includes an event summary.

## Event assistant

`POST /assistant/chat` requires authentication and accepts recent chat history:

```json
{
  "messages": [
    { "role": "user", "content": "Find a concert in July under $60" }
  ]
}
```

There must be 1–10 messages, each with role `user` or `assistant` and non-empty content of at
most 1,200 characters. Combined content is limited to 5,000 characters, and the final message
must be from the user. The endpoint is limited to 12 requests per minute in addition to the
global API rate limit.

The `200` response data contains `reply`, up to eight database-backed `events`, and
`bookingProposal` (either `null` or an event, quantity, and calculated total). The model
interprets intent; it does not author event results, access the database, or create bookings.
The user must explicitly confirm a proposal in the SPA, which then calls the ordinary booking
endpoint.

Recent chat messages are sent to the configured Gemini API by the backend. Do not include
sensitive personal information. The API key is server-side only; see [Operations](./OPERATIONS.md)
for configuration and data-use considerations.

## Health check

`GET /health` is public and returns `200` with `{ "status": "ok", "uptimeSeconds": ... }` inside
the standard success envelope. The Docker Compose health check uses this route.

## Example: authenticated event search

```powershell
$base = 'http://localhost:4000/api'
$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" `
  -ContentType 'application/json' `
  -Body '{"email":"user@eventbooking.test","password":"User@12345"}'
$token = $login.data.token
Invoke-RestMethod -Method Get -Uri "$base/events/search?category=CONCERT&minPrice=10&maxPrice=60" `
  -Headers @{ Authorization = "Bearer $token" }
```

These credentials are for the local development seed only. Never reuse them in a hosted
environment.
