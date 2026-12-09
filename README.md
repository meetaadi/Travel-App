# PsyRoam

PsyRoam is a responsive travel social app with Home, Explore, Create, and Profile pages. The current final prototype uses a React/Vite frontend, an Express API, MySQL persistence, JWT access tokens with rotating HTTP-only refresh cookies, and Socket.IO for live feed and notification updates.

## Repository layout

- `frontend/` — Vite + React app, API client, realtime client, responsive design.
- `backend/` — Express routes, validation, JWT/session handling, MySQL pool, Socket.IO.
- `database/` — base schema, ordered migrations, sample seed, and simulated destination catalog.

## Local setup

Requirements: Node.js 20+, MySQL 8.0+, and an existing MySQL server.

### Create the database and tables in MySQL Workbench

Open `database/phase4-setup.sql` in MySQL Workbench and run the full script with an account allowed to create databases and tables. It creates the `psyroam` database, all base and Phase 4 tables, migration tracking, 300 simulated destinations, and two demo traveler stories. Run it once on a new database. Destination learning notes are starter prompts, not verified travel guidance.

### Connect and run the app

1. Copy `backend/.env.example` to `backend/.env`. Set the MySQL host, port, database, user, password, and a random `JWT_SECRET` of at least 32 characters. Keep this private local file out of chat and Git.
2. If the MySQL account requires TLS, set `MYSQL_SSL_CA` in `backend/.env` to the path of your local CA certificate. You do not need to paste or upload the certificate contents.
3. From `backend/`, run `npm install` and `npm run dev`.
4. From `frontend/`, run `npm install` and `npm run dev` in a second terminal.
5. Open the Vite address shown (normally `http://127.0.0.1:5173`) and register a traveler account.

The demo accounts are content-only and cannot sign in. The alternative migration runner (`npm run db:setup -- --seed` from `backend/`) applies migrations to an already-created database.

## Configuration

Backend settings are in `backend/.env.example`: `MYSQL_*`, `JWT_SECRET`, `WEB_ORIGIN`, `HOST`, `PORT`, and `COOKIE_SECURE`. In production, use HTTPS, set `COOKIE_SECURE=true`, provide a strong private JWT secret, and set `WEB_ORIGIN` to the exact frontend origin(s). The frontend defaults to `http://127.0.0.1:4000/api`; set `VITE_API_BASE` at frontend build time for the deployed API. Socket.IO uses the same host as `VITE_API_BASE` (with `/api` removed).

## Data and privacy

`database/schema.sql` creates the Phase 3 base tables. `database/migrations/001_phase4_entities.sql` adds profile privacy, plan dates/routes/notes, place records, plan stops, shares, and notifications. The migration runner records applied filenames in `schema_migrations` and skips already-existing added columns, so interrupted first runs can be retried. Back up the database before applying migrations to an existing installation.

Plans default to private. Server queries expose only the owner’s plans, public plans, or follower-visible plans to an authenticated follower. Story visibility is checked on feeds and on story interaction routes. Profile visibility is checked on profile lookup and traveler listings. Session tokens are short-lived JWTs; refresh tokens are random, stored only as SHA-256 hashes in MySQL, and delivered in HTTP-only cookies. Request bodies are validated with Zod, SQL is parameterized, and Helmet/CORS/rate limiting are enabled.

## Realtime and deployment notes

Socket.IO authenticates each connection with the current short-lived access token. Public posts go to the public feed room; follower-visible posts go to follower user rooms; notifications are persisted and emitted to recipient rooms. This is a single-process prototype transport. Multi-instance deployment needs a Socket.IO adapter (for example, Redis), shared session storage is already in MySQL, and production operations should add structured logs, backups, monitoring, and HTTPS termination. Deploy the frontend as static assets and backend as a Node service, provision MySQL separately, set environment variables in the hosting provider, then run the migration command as a release step. No external deployment has been performed.

## Git

A local Git repository is initialized (currently on Git’s default `master` branch). No remote is configured and no code has been published. `.gitignore` excludes dependencies, build output, and local secrets.
