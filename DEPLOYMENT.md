# Deployment Guide (Render + shared Postgres)

- **GitHub** – source control  
- **Render** – backend (web), frontend (static), daily snapshot (cron)  
- **Postgres** – same database used by Render and local development (schema and data already in place; no migrations run on deploy)

## 1. Connect repo in Render

1. Render Dashboard → **New +** → **Blueprint**
2. Select this repo; Render loads [`render.yaml`](render.yaml)

This creates:

| Service               | Type   | Role                          |
|-----------------------|--------|-------------------------------|
| `netpulse-backend-sg` | web    | API (Node), health at `/api/health` |
| `netpulse-frontend`   | static | SPA (Vite build)              |
| `netpulse-daily-snapshot` | cron | Runs at UTC midnight          |

## 2. Database

Render and local dev use the **same** database. Schema and data are already applied; **do not run migrations on deploy**.

When you add or change schema (e.g. new migration in the repo):

1. Run migrations once (from repo root or Render Shell with `DATABASE_URL` set):
   ```bash
   npm run db:migrate
   ```
   (Root script runs `npm run db:migrate --prefix backend`.)
2. Deploy as usual; no pre-deploy migration step.

## 3. Environment variables

`render.yaml` declares every variable that has no usable default in the code; each secret lives in exactly one place:

- **`netpulse-secrets` env group** (defined under `envVarGroups` in `render.yaml`, attached to the backend and cron): `DATABASE_URL`, `FINNHUB_API_KEY`, `FRONTEND_BASE_URL`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_CALLBACK_URL`.
- **`netpulse-backend-sg` service**: secrets only the API needs (`MICROSOFT_OAUTH_CLIENT_ID`, `MICROSOFT_OAUTH_CLIENT_SECRET`, `APPLE_*`), the generated `SNAPSHOT_CRON_TOKEN`, and non-secret fixed values.

Secrets are `sync: false`: they are never stored in git. On a **new** Render account, creating the Blueprint creates the group and asks you for each `sync: false` value once; afterwards you change values in the Render dashboard (a Blueprint sync does not prompt again). Values written in `render.yaml` (`value:`) are re-applied on every Blueprint sync, so change those in the file, not the dashboard.

Not covered by the Blueprint: the custom domains (e.g. `api.myworthtrack.com`, added under each service's **Settings → Custom Domains**) and the Neon database (create it, set `DATABASE_URL`, run `npm run db:migrate`).

Configure the following.

### Backend (`netpulse-backend-sg`)

| Variable | Required | Description |
|----------|----------|-------------|
| **Database** | | |
| `DATABASE_URL` | Yes | Postgres connection string (same as local dev). Prefer Neon **pooled** host when using Neon. |
| `DATABASE_SSL` | No | `true` (default) or `false`. Use `true` for Neon/cloud Postgres. |
| `PGPOOL_MAX` | No | Max clients per process in the `pg` pool (default `10`). Lower on Neon free tier or when running many instances—see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). |
| **App & auth** | | |
| `FRONTEND_BASE_URL` | Yes | Frontend origin for CORS and redirects, e.g. `https://app.myworthtrack.com` (no trailing slash). |
| `AUTH_SESSION_TTL_MS` | No | Session lifetime in ms; default in blueprint is 14 days. |
| `MIGRATION_BIND_ENABLED` | No | `true` if you use migration bind in auth; default in blueprint. |
| `SNAPSHOT_CRON_TOKEN` | No | Secret for HTTP-triggered snapshot; optional if only using Render cron. |
| **OAuth – Google** | | |
| `GOOGLE_OAUTH_CLIENT_ID` | If using Google | From Google Cloud Console. |
| `GOOGLE_OAUTH_CLIENT_SECRET` | If using Google | From Google Cloud Console. |
| `GOOGLE_OAUTH_CALLBACK_URL` | If using Google | `https://api.myworthtrack.com/api/auth/google/callback` (or your backend URL). |
| `MICROSOFT_OAUTH_CLIENT_ID` | If using Microsoft | Application (client) ID; see `docs/MICROSOFT_LOGIN.md`. |
| `MICROSOFT_OAUTH_CLIENT_SECRET` | If using Microsoft | Client secret value (expires; max 24 months). |
| `MICROSOFT_OAUTH_CALLBACK_URL` | If using Microsoft | `https://api.myworthtrack.com/api/auth/microsoft/callback` |
| `WEBAUTHN_RP_ID` | Passkeys | `myworthtrack.com` (set in `render.yaml`). Never change it once passkeys exist. |
| `WEBAUTHN_ORIGINS` | No | Frontend origin(s) allowed to use passkeys; defaults to `FRONTEND_BASE_URL`. |
| **OAuth – Apple** | | |
| `APPLE_CLIENT_ID` | If using Apple | From Apple Developer. |
| `APPLE_CLIENT_SECRET` | If using Apple | From Apple Developer. |
| `APPLE_CALLBACK_URL` | If using Apple | `https://api.myworthtrack.com/api/auth/apple/callback`. |
| **Market data** | | |
| `FINNHUB_API_KEY` | Yes (for stocks) | From Finnhub. |
| `FX_PROVIDER_FALLBACK` | No | `open.er-api` when unset; set `none` / `off` / `false` to disable secondary FX. |

Optional: `PORTFOLIO_CONFIG_JSON` (JSON string) for portfolio config overrides.

### Frontend (`netpulse-frontend`)

Defined in `render.yaml`; override in Render only if needed:

| Variable | Value | Description |
|----------|--------|-------------|
| `VITE_API_BASE_URL` | `https://api.myworthtrack.com` | Backend API base URL (baked in at build time). |
| `VITE_SHOW_DEVELOPMENT_PAGE` | `false` | Set `true` to show dev/debug page. |

### Cron (`netpulse-daily-snapshot`)

Uses same DB and market-data env; no OAuth or frontend URL. From group or service:

- `DATABASE_URL`, `DATABASE_SSL` (optional)
- `FINNHUB_API_KEY`, `FX_PROVIDER_FALLBACK` (optional)

## 4. OAuth callback URLs

In each provider’s console, set the callback URL to your **backend** domain:

- Google: `https://api.myworthtrack.com/api/auth/google/callback`
- Apple: `https://api.myworthtrack.com/api/auth/apple/callback`

## 5. Custom domains (optional)

- **Frontend:** e.g. `app.myworthtrack.com` → point to `netpulse-frontend` on Render.
- **Backend:** e.g. `api.myworthtrack.com` → point to `netpulse-backend-sg` on Render.

Ensure `FRONTEND_BASE_URL` and `VITE_API_BASE_URL` match the URLs you use (see `render.yaml` and frontend env above).

## 6. Daily snapshot cron

- **Schedule:** `0 0 * * *` (UTC midnight).
- **Command:** `npm run cron:daily-snapshot --prefix backend` (writes net worth history to the shared DB).

**Behavior, schema (`fx_daily_rates`, nullable `total_cny`), skip rules, and comparison to older cron logic:** [`docs/CRON_DAILY_SNAPSHOT.md`](docs/CRON_DAILY_SNAPSHOT.md).

**Re-run / repair a bad row (e.g. `total_cny = 0` when FX failed):**

1. Deploy or run locally with valid `DATABASE_URL` and market env (so Frankfurter/Finnhub can succeed).
2. Run the same command again. Today’s `daily` snapshot is **replaced** (delete by `user_id` + `date_utc` + `source = daily'`, then insert).
3. To fix a **specific UTC date** (not today), set `SNAPSHOT_DATE_UTC=YYYY-MM-DD` when running:
   ```bash
   SNAPSHOT_DATE_UTC=2026-03-07 npm run cron:daily-snapshot --prefix backend
   ```

Snapshots are **skipped** (not written) when you still hold cash/positions but net worth would compute as zero—usually missing FX or missing quotes—so a bad zero row is less likely than before.

No pre-deploy command is configured; the database is shared with local dev and is not migrated on deploy.

## 7. Performance (production load)

To keep app load fast and reliable in production:

- **Single dashboard request** – The frontend calls `GET /api/dashboard` once after login. That endpoint returns both `netWorth` and `portfolio` in one response. Net Worth and Portfolio pages share this data, so switching tabs does not trigger another heavy request.
- **Quotes never block the 60s poll** – Prices refresh after 1 minute; for 5 more minutes the last price is served instantly while the refresh runs in the background (`SwrCache` in `backend/src/lib/swrCache.js`). A displayed price can therefore be about 2 minutes old.
- **One FX request** – All supported currencies are fetched in a single call, cached for an hour, and the last known rates are kept if the providers fail.
- **Health checks skip the database** – `/api/health` runs no query, so Render's constant polling does not keep Neon awake.
- **Only changed parts redeploy** – `buildFilter` in `render.yaml`: a docs or frontend change does not restart the API.
- **Timeouts on external APIs** – Outbound requests to Frankfurter, Finnhub, and crypto providers (Coinbase, etc.) use a 10s timeout. If a provider is slow or down, the request fails that part instead of hanging the whole dashboard.
- **Cold starts** – On Render’s free tier the backend can spin down when idle; the first request after that may be slow. Use a paid plan or a keep-alive ping to reduce cold starts.

## 8. Enabling Apple login

The login page shows an Apple button; it is **enabled** only when the backend has the required environment variables set. Configure the following.

### Apple Sign In

1. **Apple Developer account**  
   Go to [developer.apple.com](https://developer.apple.com) → **Certificates, Identifiers & Profiles** → **Identifiers** → create an **App ID** (or use an existing one). Enable **Sign in with Apple**.

2. **Services ID (for web)**  
   Create an **Services ID** (e.g. `com.myworthtrack.web`). Enable **Sign in with Apple**, and add your backend callback URL:
   - **Return URL:** `https://api.myworthtrack.com/api/auth/apple/callback`  
   (Use your real backend URL; for local dev use `http://localhost:4000/api/auth/apple/callback`.)

3. **Keys (client secret)**  
   Create a **Key** under **Keys**, enable **Sign in with Apple**, and link it to your App ID. Download the `.p8` private key once (Apple does not show it again).  
   The backend expects **one** of:
   - **Option A:** Set `APPLE_CLIENT_SECRET` to a **JWT** you generate from that key (see [Apple’s docs](https://developer.apple.com/documentation/sign_in_with_apple/generate_and_validate_tokens)). This JWT expires (e.g. 6 months); regenerate and update the env var before expiry.  
   - **Option B:** If you use a tool or script that outputs a long-lived JWT, put that JWT in `APPLE_CLIENT_SECRET`.

4. **Backend env vars** (e.g. on Render, in your env group or backend service):

   | Variable | Example / note |
   |----------|-----------------|
   | `APPLE_CLIENT_ID` | Your **Services ID** (e.g. `com.myworthtrack.web`). |
   | `APPLE_CLIENT_SECRET` | The JWT client secret (from key above). |
   | `APPLE_CALLBACK_URL` | `https://api.myworthtrack.com/api/auth/apple/callback` |

5. **Redeploy** the backend so it picks up the new vars. The “Continue with Apple” button will then use Apple Sign In; if any of these are missing, the backend treats Apple as not configured.

**Summary:** Services ID → Return URL in Apple; Key → JWT as `APPLE_CLIENT_SECRET`; set `APPLE_CLIENT_ID`, `APPLE_CALLBACK_URL`, and `APPLE_CLIENT_SECRET` on the backend. Replace `api.myworthtrack.com` with your real backend URL if different.
