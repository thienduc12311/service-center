# Service Center

Service Center is a multi-tenant worship-service planning application. Organizations can build reusable service plans, arrange songs and chord charts, schedule teams, track responses and conflicts, and manage blockouts. The repository contains a React web app, an Express API, an Expo mobile app, shared TypeScript contracts, and a Supabase/Postgres schema with row-level security.

## Architecture

- `frontend` — React 19, Vite, TanStack Query, and Tailwind CSS web client.
- `admin` — the super-admin dashboard (`admin.graceaogchurch.com`), same stack as `frontend`. See `docs/plans/super-admin-dashboard.md`.
- `backend` — Express 5 API. Authenticated requests use the caller's Supabase token so Postgres RLS remains the primary tenant boundary.
- `mobile` — Expo/React Native client using the same API and shared contracts.
- `packages/shared` — Zod schemas, database/domain types, API client, and ChordPro helpers.
- `supabase` — local Supabase configuration, ordered migrations, RLS policies, and seed data.

## Requirements

- Node.js 26.8.1 or newer
- npm 11.19.0 or newer
- Supabase CLI and Docker Desktop for the local database
- Docker with Compose for the containerized web/API option

## Run locally

Install dependencies and start Supabase:

```bash
npm install
npm run db:start
```

Copy the example environment files and replace the placeholder keys with the local values printed by `supabase start`:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Run the web app and API together:

```bash
npm run dev
```

Open `http://localhost:5173`. The API listens on `http://localhost:4000`, and Supabase Studio is available at `http://localhost:54323`.

To run the mobile app instead, keep Supabase and the API running and use:

```bash
npm run dev:mobile
```

### Super-admin dashboard

The `admin` app runs beside the API on its own port:

```bash
cp admin/.env.example admin/.env
npm run dev:admin
```

Open `http://localhost:5174` and sign in with an account listed in `private.platform_admins`
(see `docs/operations/platform-admins.md`); accounts themselves are created in the main app.
The first sign-in walks you through setting up an authenticator app, because every admin route
needs two-factor login. `VITE_APP_URL` is the main web app, used by "Open in Service Center".
The API only answers origins listed in `CORS_ORIGINS`, so `backend/.env` needs
`http://localhost:5174` there too.

## Run with Docker Compose

Start local Supabase first. In `backend/.env`, use `http://host.docker.internal:54321` for `SUPABASE_URL` so the API container can reach the host service. Then export the public frontend build values and start the containers:

```bash
export VITE_SUPABASE_URL=http://127.0.0.1:54321
export VITE_SUPABASE_ANON_KEY=your-local-anon-key
docker compose up --build
```

Open `http://localhost:8080`. The browser reaches Supabase on the host and the API at `http://localhost:4000`.

The frontend image is a static Nginx build; `VITE_*` values are embedded at image build time. Rebuild the image after changing them. Keep service-role credentials only in `backend/.env`; never expose them as frontend build arguments.

Individual images can also be built from the repository root:

```bash
docker build -f backend/Dockerfile -t service-center-backend .
docker build -f frontend/Dockerfile \
  --build-arg VITE_SUPABASE_URL=http://127.0.0.1:54321 \
  --build-arg VITE_SUPABASE_ANON_KEY=your-local-anon-key \
  --build-arg VITE_API_URL=http://localhost:4000 \
  -t service-center-frontend .
```

## Deploy to Vercel and Supabase

The deployment is three pieces: a hosted Supabase project, a Vercel project for the static
web client, and a second Vercel project that runs the Express API as a serverless function.
The super-admin dashboard is a third, optional Vercel project (section 4).
The API gets its own project so it can have its own domain, region and function limits, and
so an API deploy does not rebuild the web bundle.

### 1. Supabase

Link the repository to a hosted project and apply the migrations:

```bash
supabase link --project-ref your-project-ref
npm run db:push
```

`db:push` applies migrations only; it never runs `supabase/seed.sql`, which is local
fixture data. Never run `supabase db reset` against a linked project — it drops the
database. Watch the output for the storage policies in `20260101000100_rls.sql` and
`20260905000100_branding_and_songbooks.sql`: those create buckets and policies on
`storage.objects`, and are the one step that occasionally has to be finished in the
dashboard.

`supabase/config.toml` configures the **local** stack only. The hosted project needs the
same values set under **Authentication → URL Configuration**:

- Site URL: `https://app.yourdomain.com`
- Redirect URLs: `https://app.yourdomain.com/**`, `https://*-your-team.vercel.app/**` for
  preview deployments, and `servicecenter://auth-callback` for the mobile app.

Take the project URL and the `anon` and `service_role` keys from **Settings → API**.

### 2. Web client project

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Include source files outside the Root Directory | enabled |
| Build & install commands | from `frontend/vercel.json` |

The root directory has to be `frontend` so Vercel reads `frontend/vercel.json`; the
include-outside-root option is what makes `packages/shared` and the workspace lockfile
available to the build. The rewrite in that file is the SPA fallback — without it a hard
refresh on a nested route returns 404.

Environment variables (Production and Preview):

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_API_URL=https://api.yourdomain.com
```

Vite embeds these at build time, so changing one requires a redeploy.

### 3. API project

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Include source files outside the Root Directory | enabled |
| Function region | the region hosting your Supabase project |

`backend/vercel.json` compiles the API and routes every path to `backend/api/index.js`,
which exports the Express app from `createApp()`. `backend/src/index.ts` — the
`listen()`-based entrypoint used by Docker and local development — is not executed on
Vercel, so anything it wires up at boot is duplicated in `api/index.js`.

Set the function region close to Supabase. Every authenticated request opens an RLS-scoped
Postgres connection, so a cross-continent hop is paid on each one.

Environment variables mirror `backend/.env.example`, with the split domains:

```
NODE_ENV=production
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
CORS_ORIGINS=https://app.yourdomain.com
APP_URL=https://app.yourdomain.com
API_URL=https://api.yourdomain.com
```

`APP_URL` is the host in invitation and assignment-response links; `API_URL` is the host in
the ICS calendar subscription feed. They are different hosts in this topology — do not set
them to the same value.

### 4. Admin dashboard project

| Setting | Value |
|---|---|
| Root Directory | `admin` |
| Include source files outside the Root Directory | enabled |
| Build & install commands | from `admin/vercel.json` |
| Domain | `admin.graceaogchurch.com` |

Same setup as the web client: `admin/vercel.json` installs and builds from the repository
root, rewrites every path to `index.html`, and sends `X-Robots-Tag: noindex` so the dashboard
stays out of search results.

Environment variables (Production and Preview):

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_API_URL=https://api.yourdomain.com
VITE_APP_URL=https://app.yourdomain.com
```

Add the dashboard's origin to the API project's `CORS_ORIGINS`
(for example `CORS_ORIGINS=https://app.yourdomain.com,https://admin.graceaogchurch.com`).
Supabase needs TOTP multi-factor authentication enabled (**Authentication → Multi-Factor**),
since every admin route requires a session that completed two-factor login.

### Preview deployments and CORS

`backend/src/app.ts` matches origins exactly, and every preview deployment of the web client
gets a new hostname. Set `CORS_ALLOW_VERCEL_PREVIEWS=true` on the API project's **Preview**
environment to allow `*.vercel.app` origins. Leave it unset in production, where the origin
is known and should stay pinned.

Cross-origin cookies are not a concern here: the client authenticates with a bearer token
taken from the Supabase session, so no cookie crosses between the two domains.

### Build-time dependencies

Both projects install with `npm ci --include=dev`. Vercel sets `NODE_ENV=production` for
the build, and npm's `omit` setting defaults to `dev` whenever it sees that, so a plain
`npm ci` skips every devDependency — including `typescript` and `vite`, which are exactly
what the build needs. The symptom is `sh: line 1: tsc: command not found` and an exit code
of 127 while building `@service-center/shared`. The flag forces them back in.

### Serverless caveats

A Vercel function is frozen as soon as it flushes a response, so anything that has to outlive
a response needs Vercel's `waitUntil` and Fluid compute enabled on the API project. Nothing in
the API does that today — every route finishes its work before it replies.

The rate limiter in `backend/src/app.ts` uses an in-memory store, so each function instance
counts independently and the effective limit is higher than the configured one. Use Vercel's
firewall rate limiting if you need a hard ceiling.

Finally, check that the Node version selected in each project satisfies the `engines` range
in the root `package.json`, or installation fails before the build starts.

## Database workflow

```bash
npm run db:reset          # apply migrations and seed local data
npm run db:diff -- name   # generate a migration from local schema changes
npm run db:push           # apply pending migrations to a linked project
npm run db:stop
```

Schema changes belong in new files under `supabase/migrations`. Every table is evaluated for RLS, tenant filtering, constraints, and indexes; do not rely on API checks as a replacement for database authorization.

## Quality checks

```bash
npm run build
npm run typecheck
npm test
```

For focused backend work:

```bash
npm test -w @service-center/backend
npm run test:watch -w @service-center/backend
```

## Environment variables

Backend variables are documented in `backend/.env.example`. Required secrets are `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`; the latter must never be committed or sent to a client.

Frontend variables are documented in `frontend/.env.example`, and the admin dashboard's in `admin/.env.example`. Every value in either is public because Vite includes it in the browser bundle.

## Email delivery

Transactional email (assignment notifications, organization invitations) goes out through
[Resend](https://resend.com). Delivery is behind a pluggable transport in
`backend/src/services/notifications.ts`, so email is **optional in development**: if
`RESEND_API_KEY` is unset the app falls back to a console transport that logs what it
would have sent. Nothing breaks, and no external account is needed to run locally.

Set these in `backend/.env` when you do want real email:

| Variable | Example | Notes |
|---|---|---|
| `RESEND_API_KEY` | `re_...` | Unset = log to console instead of sending |
| `MAIL_FROM_ADDRESS` | `notifications@example.org` | Must be on a domain verified with Resend |
| `MAIL_FROM_NAME` | `Service Center` | Display name; the organization name is used when one is in scope |

### Verifying a sending domain (SPF and DKIM)

**Status: not yet done — no sending domain is configured for this project.** Until these
steps are completed, leave `RESEND_API_KEY` unset and email will be logged rather than
sent. Resend will not deliver mail from an unverified domain, and mail sent from one that
skips these records is rejected or filed as spam by Gmail and Outlook.

You need a domain you control and access to its DNS records.

1. **Pick a subdomain to send from.** Use something like `mail.example.org` or
   `notifications.example.org` rather than your root domain. Sending from a subdomain means
   a future deliverability problem cannot damage the reputation of your main domain's
   email.

2. **Add the domain in Resend.** Dashboard → **Domains** → **Add Domain**, enter the
   subdomain, and pick the region closest to your users. Resend then shows you three DNS
   records to create.

3. **Add the DKIM record.** A `TXT` record, typically at name `resend._domainkey`, holding
   a long public key. This is what lets receiving servers verify the message was really
   sent by you and was not altered in transit. Copy the value exactly — a truncated key
   fails silently.

4. **Add the SPF record.** A `TXT` record at the subdomain itself, with a value like
   `v=spf1 include:amazonses.com ~all`. This declares which servers may send mail using
   your domain.

   If a `TXT` record already exists for that exact name, **merge the `include:` into it
   rather than adding a second record.** A domain with two SPF records fails SPF entirely —
   this is the single most common mistake here.

5. **Add the MX record for bounces**, as shown in the Resend dashboard (usually
   `feedback-smtp.<region>.amazonses.com` at priority 10). This is how bounces and
   complaints get reported back, which is what keeps your sending reputation healthy.

6. **Wait for verification.** Click **Verify** in Resend. DNS propagation usually takes
   minutes but can take up to 48 hours. Do not change the records while it is pending.

7. **Set the environment variables.** Put the API key in `RESEND_API_KEY` and set
   `MAIL_FROM_ADDRESS` to an address on the now-verified subdomain. The API key is a
   secret: keep it out of git, and never expose it to the frontend.

8. **Send a test**, then check the message in Gmail via **Show original**. You want
   `SPF: PASS` and `DKIM: PASS`.

**Recommended once mail is flowing:** add a DMARC record — a `TXT` record at `_dmarc.<your
domain>` with `v=DMARC1; p=none; rua=mailto:you@example.org`. `p=none` changes nothing
about delivery; it just asks receiving servers to report who is sending as your domain, so
you can see problems before tightening the policy later.

## Engineering guidance

Conventions are enforced, not documented: `npm run check` (repo lint in `scripts/conventions/`, typecheck, tests, i18n) must pass, CI also runs the SQL suites (`npm run test:db`), `.githooks/pre-commit` keeps work off `main`, and `.claude/settings.json` denies resets of the shared local database.
