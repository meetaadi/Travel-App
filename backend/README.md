# PsyRoam API

Express API for account creation, JWT access sessions, and persisted travel-social data.

## Local setup

1. Copy `.env.example` to `.env` and set the MySQL host, user, and password. The database setup command needs permission to create the `psyroam` database and tables.
2. Run `npm install`, then `npm run db:setup -- --seed` from this folder. This creates the schema and adds two public sample travelers; they cannot sign in.
3. Replace `JWT_SECRET` with a private random value of at least 32 characters.
4. Run `npm run dev` from this folder.
5. Run the frontend at `http://127.0.0.1:5173` in another terminal.

The API listens on `127.0.0.1:4000`. `GET /api/health` confirms MySQL connectivity. Refresh tokens are stored as hashes in MySQL and sent to browsers in an HTTP-only cookie; API access tokens expire after 15 minutes. Use HTTPS and `COOKIE_SECURE=true` outside local development.
