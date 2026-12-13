# Gather frontend

The React single-page app for the Event Ticket Booking System. It uses Vite, TypeScript,
Framer Motion for transitions, and a custom responsive visual system.

## Features

- Register and sign in with the backend JWT API.
- Discover and search upcoming events by name, venue, category, dates, and price.
- Ask the optional Gather assistant to find events using natural language; confirm any
  assistant-proposed booking explicitly before it is sent to the booking API.
- Select ticket quantities, see the calculated booking total, book immediately, and cancel
  eligible bookings.
- Admin event management: create, edit, archive, and add seats while preserving booking history.
- Responsive layouts, reduced-motion support, loading/error/empty states, and API error feedback.

## Run locally

Start the database and backend from the repository root using the steps in the
[operations guide](../docs/OPERATIONS.md). The API performs migrations on startup:

```powershell
if (!(Test-Path .\backend\.env)) {
  Copy-Item .\backend\.env.example .\backend\.env
}
docker compose --env-file backend\.env up -d --build db api
```

Run the demo seed step in the operations guide before expecting sample events. In another
terminal, start the SPA:

```powershell
Set-Location frontend
npm ci
npm run dev
Set-Location ..
```

Open <http://localhost:5173>. Vite proxies `/api` requests to `http://localhost:4000`.
Set `VITE_API_PROXY_TARGET` to override the backend address.

The backend seed script provides demo accounts:

- Admin: `admin@eventbooking.test` / password from `SEED_ADMIN_PASSWORD`
- User: `user@eventbooking.test` / `User@12345`

The assistant requires a backend-only `GEMINI_API_KEY` in `backend\.env`. User chat messages are
sent to Google Gemini to interpret event searches. Free-tier prompts may be used by Google to
improve its products; do not include sensitive personal information. The key is never included
in the frontend bundle. Model availability, quotas, and provider data-use terms can change; see
the [operations guide](../docs/OPERATIONS.md).

Run `npm test` for API-client contract tests and `npm run build` for the production bundle. The
multi-stage `Dockerfile` packages the SPA in Nginx and reverse-proxies `/api/` to the configured
`API_UPSTREAM`. The current styling is responsive custom CSS; Tailwind is not a declared dependency.

## API integration

The frontend expects the REST API envelope and routes documented in the
[API reference](../docs/API.md). It stores the JWT and minimal user profile in browser local
storage. The backend confirms bookings immediately and returns seats when a booking is cancelled.
No payment or email provider credentials are required.

Category photography is bundled locally under `public/images/events/` and sourced from
[Unsplash](https://unsplash.com/); the visual layout and branding are original to Gather.
