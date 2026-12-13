# Local operations and configuration

This guide covers the checked-in local Docker setup and the configuration expected by the
backend. A Railway deployment workflow is included, but it does not deploy until the project,
service IDs, environment variables, secrets, and production approval policy are configured in
GitHub and Railway.

## Prerequisites

- Docker Desktop with Docker Compose v2.
- Node.js 20.19 or later and npm for running the frontend and backend scripts on the host. Node 22
  is used by Docker and CI; Node 20.6 or later is needed for the documented `--env-file` seed
  command.
- PowerShell commands below assume the repository root as the current directory.

## Start the application with Docker

Create a local environment file only if one does not already exist. Preserve an existing file
and its values:

```powershell
if (!(Test-Path .\backend\.env)) {
  Copy-Item .\backend\.env.example .\backend\.env
}
```

Start PostgreSQL and the API:

```powershell
docker compose --env-file backend\.env up -d --build
docker compose ps
```

The API container waits for PostgreSQL, applies checked-in migrations with
`prisma migrate deploy`, then starts the server on port `4000`. The PostgreSQL data is stored
in the named Docker volume `pgdata`.

### Seed local demo data

The seed script creates an admin, a regular user, and 100 upcoming events across all four
categories in development: 18 curated examples plus 82 generated examples from
`backend/prisma/seed-events.ts`. It is idempotent and only creates missing sample events;
rerunning it does not refresh existing event dates or reset seats. Run it from the host with
backend dependencies installed; the production API image does not include the TypeScript
development runner used by the seed script.

```powershell
Set-Location backend
npm ci
node --env-file=.env --import tsx prisma/seed.ts
Set-Location ..
```

The development seed defaults are:

| Account | Email | Password |
| --- | --- | --- |
| Admin | `admin@eventbooking.test` | Value of `SEED_ADMIN_PASSWORD` (default: `Admin@12345`) |
| User | `user@eventbooking.test` | `User@12345` |

These are local demo credentials only. Do not use them in a hosted environment.

### Start the frontend

In another terminal:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` requests to `http://localhost:4000`. Set
`VITE_API_PROXY_TARGET` before starting Vite to use a different backend address.

### Check service health and logs

```powershell
Invoke-RestMethod http://localhost:4000/api/health
docker compose logs --tail 100 api
docker compose logs --tail 100 db
```

Use `docker compose ps` to inspect service health and `docker compose stop` to stop without
removing data.

## Environment variables

`backend/.env.example` is the development template. The `.env` file is ignored by Git and must
not be committed or copied into a frontend environment file.

| Variable | Required | Default / behavior |
| --- | --- | --- |
| `NODE_ENV` | No | `development`; supported values are `development`, `test`, `production`. |
| `PORT` | No | `4000`; positive integer. |
| `DATABASE_URL` | Yes | PostgreSQL connection string. Host-side local value uses `localhost`; the API container uses service host `db`. |
| `JWT_SECRET` | Yes | At least 16 characters for development/test; at least 32 characters in production. Generate a unique secret for each deployment. |
| `JWT_EXPIRES_IN` | No | `1d`. |
| `BCRYPT_ROUNDS` | No | `10`; integer from 4 to 15. |
| `CORS_ORIGIN` | No | `*` in the template. Production requires one or more public HTTPS origins, comma-separated. |
| `LOG_LEVEL` | No | `info`; supported pino levels are validated by the application. |
| `RATE_LIMIT_WINDOW_MINUTES` | No | `15`. |
| `RATE_LIMIT_MAX` | No | `100` requests per window for the general API limiter. |
| `GEMINI_API_KEY` | No | If omitted, the application works but assistant requests are unavailable. Keep the key server-side. |
| `GEMINI_MODEL` | No | `gemini-3.8-flash`; model availability and quotas can change. |
| `SEED_ADMIN_EMAIL` | No | Local default is `admin@eventbooking.test`; use a unique value outside local development. |
| `SEED_ADMIN_PASSWORD` | No | Local default is `Admin@12345`; production seed requires an explicitly set password of at least 16 characters. |

The Compose file supplies the container's PostgreSQL connection string independently of the
host-side `DATABASE_URL` in `backend/.env`. Do not put database credentials, JWT secrets, or
Gemini keys in `frontend/.env*` or `VITE_*` variables.

## Railway staging and production

`.github/workflows/deploy-railway.yml` runs after the `CI` workflow succeeds on `main`. It deploys
the API first (which applies pending Prisma migrations at startup), followed by the frontend.
The frontend Nginx container serves the SPA and reverse-proxies `/api/` to the API's private
Railway address through `API_UPSTREAM`.

Configure these repository variables without storing secrets in YAML:

| Variable | Purpose |
| --- | --- |
| `RAILWAY_PROJECT_ID` | Railway project containing both app services |
| `RAILWAY_API_SERVICE_ID` | API service ID |
| `RAILWAY_FRONTEND_SERVICE_ID` | Frontend service ID |
| `RAILWAY_STAGING_ENVIRONMENT` | Railway staging environment name or ID |
| `RAILWAY_PRODUCTION_ENVIRONMENT` | Railway production environment name or ID |
| `RAILWAY_PRODUCTION_FRONTEND_URL` | Production frontend URL shown on the GitHub deployment |

Add a project-scoped `RAILWAY_TOKEN` as a GitHub Actions secret available to both the `staging`
and `production` environments. Do not paste the token into chat or commit it. Create GitHub
environments named `staging` and `production`; configure required reviewers for `production` in
repository settings. Without that environment protection, GitHub will not pause for approval.

Create separate Railway staging and production services/environments and configure the required
runtime variables in each:

- API: `NODE_ENV=production`, `DATABASE_URL` referencing that environment's managed PostgreSQL,
  `JWT_SECRET` (unique, at least 32 characters), exact HTTPS `CORS_ORIGIN`, and any optional
  `GEMINI_API_KEY`.
- Frontend: `API_UPSTREAM` pointing to the API's private hostname and port, such as
  `http://<api-private-host>:4000`. Keep the browser-facing API path as `/api`.
- Use a separate PostgreSQL database and JWT secret in staging and production. Keep production
  database backups and restore procedures enabled and tested.

Protect `main` with pull-request review and require the backend, frontend, and container CI
checks before merging. The repository cannot enforce this setting through workflow YAML alone.
Railway builds each service from the same tested commit; it does not yet promote a single
immutable image artifact from staging to production.

## Database lifecycle and data safety

- Checked-in migrations live in `backend/prisma/migrations/`.
- The API Docker image runs `prisma migrate deploy` before starting the server.
- Local development schema changes should be made through Prisma migrations, reviewed, and
  committed with the schema change.
- The test suite uses a different database and resets its schema. See [Testing](./TESTING.md).
- `docker compose down` stops and removes containers but preserves the named data volume.
- `docker compose down -v` also deletes the PostgreSQL data volume. This is destructive; use it
  only when intentionally discarding all local database contents.

For a real production deployment, configure managed PostgreSQL backups and verify restore
procedures before relying on the service. This repository does not configure a backup schedule.

## Assistant and data handling

The assistant is optional. Configure `GEMINI_API_KEY` in the backend environment, then recreate
the API container so Compose applies the changed environment:

```powershell
docker compose --env-file backend\.env up -d api
```

The browser sends bounded recent chat history to the backend; the backend sends it to the
configured Gemini API for intent extraction. Event results are fetched from the application's
PostgreSQL database. The model cannot create or modify bookings; a user must confirm a proposal
and the existing booking endpoint performs the reservation.

Provider data handling and free-tier terms may change. Do not send sensitive personal
information. Rotate any key that has been exposed, and never commit keys or include them in
screenshots, logs, or assessment prompt exports.

## Security and production readiness

Before any public deployment:

- Set `NODE_ENV=production`, a unique JWT secret of at least 32 characters, and the exact HTTPS
  frontend origin(s) in `CORS_ORIGIN`.
- Store secrets in the hosting platform's secret manager; do not upload `.env`.
- Use a unique admin email/password and do not leave local demo credentials enabled.
- Put the frontend and API behind HTTPS; configure PostgreSQL access, backups, monitoring, and
  recovery separately.
- Review the deployment's rate limiting. The current express-rate-limit setup uses its default
  in-process store; multiple API replicas need a shared store for coordinated limits.
- Account for the frontend's localStorage-based JWT storage when assessing XSS risk. The app
  does not implement refresh tokens or server-side logout.
- Confirm the current Gemini model and provider data-use terms before enabling the assistant for
  real users.

The repository includes Docker startup migrations, health checks, and CI smoke coverage, but
those alone do not constitute a complete production operations setup.

## Troubleshooting

| Symptom | Checks |
| --- | --- |
| API container exits at startup | Check `docker compose logs api`; verify `JWT_SECRET`, PostgreSQL readiness, and migration errors. |
| Port `5432` or `4000` is already in use | Stop the conflicting service or change the Compose port mapping and corresponding host configuration. |
| Frontend loads but API calls fail | Verify `docker compose ps`, `http://localhost:4000/api/health`, and `VITE_API_PROXY_TARGET`. |
| No events appear | Run the development seed script and confirm the sample event dates are still upcoming. |
| Assistant reports unavailable | Check that `GEMINI_API_KEY` is set in the backend environment, recreate the API container, and review provider quota/model configuration and API logs. |
| API rejects browser requests | Check `CORS_ORIGIN` against the exact browser origin, including scheme and port. |
