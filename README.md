# Market Price Monitor

![CI](https://github.com/Taje-P-A-Thomas/market-price-monitor/actions/workflows/ci.yml/badge.svg)

Turn messy scraped price feeds into numbers you can trust, with a cleaning pipeline, outlier detection and a price dashboard.

Designed and Developed by Tajé Pierre André Thomas.

**Live demo:** https://taje-etl-market-monitor.vercel.app  
**Portfolio pillar:** Data & Governance  
**More of my work:** [all projects](https://github.com/Taje-P-A-Thomas?tab=repositories)

## Screenshots

![Price dashboard: rows in and out, outliers, data quality, price alerts and category trends](docs/screenshots/dashboard.jpg)
_Price dashboard: rows in and out, outliers, data quality, price alerts and category trends._

![A pipeline run: before-and-after quality and the step-by-step cleaning log](docs/screenshots/pipeline-run.jpg)
_A pipeline run: before-and-after quality and the step-by-step cleaning log._

![Owner view (read-only in the demo): accounts, data health and records by table](docs/screenshots/owner-view.jpg)
_Owner view (read-only in the demo): accounts, data health and records by table._

## The problem

Scraped price data arrives messy: store names vary, prices and dates are in odd formats, and misplaced decimals throw off every average.

## What it does

Upload store price feeds as CSV, match the columns, run a cleaning pipeline you control and load the result. Duplicates and outliers are caught and every run is logged with before-and-after data quality.

- CSV upload with column matching
- Configurable cleaning pipeline, saved as presets
- IQR and z-score outlier detection per product
- Run history with logs and quality scores
- Price dashboard: category index, basket by store, price alerts

## Who it's for

Analysts, retailers and researchers who track prices across stores.

## How it works

Store price feeds come in as CSV files. You match the columns, then run a cleaning pipeline you set up and save as a preset: it removes duplicates and flags outliers for each product with IQR and z-score checks. Every run is logged with before-and-after data quality scores, and the cleaned data feeds a dashboard with a category price index, basket cost by store and price alerts.

## Built with

| | |
|---|---|
| **Languages** | JavaScript (JSX), SQL, CSS |
| **Tools** | Next.js 15 (App Router), React 19, Server Actions, Route Handlers, Neon Postgres (pg), shared @pillar/core package (sign-in, database, SVG charts), Vercel, ETL pipeline, IQR and z-score outlier detection, SVG charts |
| **Architecture** | Browser → Next.js 15 App Router on Vercel (React Server Components and Server Actions) → CSV ingest, cleaning pipeline and outlier detection (ETL) → shared core: hashed cookie session tokens, scrypt-hashed passwords, activity log and owner view → Neon Postgres (own table prefix) |

## Accessibility and quality

- Every field has a name a screen reader reads out, including the fields inside tables.
- A "Skip to content" link, a clear keyboard focus ring, and dialogs that keep focus inside until you close them.
- Text colours meet contrast guidelines, and buttons are at least 40 px tall on phones.
- Loading, error and "page not found" screens, so nothing ever shows a blank page.
- A share image and preview text for links posted in chats and social apps.
- Security headers (HSTS, no-sniff, frame and referrer rules) on every response.

## Accounts, owner view and your data

- **Accounts.** Email and password sign-up (scrypt with a salt per password), or one tap on the shared demo account. The session cookie holds a random 32-byte token and the database keeps only its SHA-256 hash; sessions last 30 days. Wrong passwords are limited per email (5) and per address (20) in 15 minutes, counted in Postgres.
- **Your records only.** Every API route needs a signed-in account and looks records up together with the account's id, so nobody can read or change someone else's rows (a test checks every route for this).
- **Your account** (`/account`): change your name, download everything you saved (one JSON file, or a CSV per table), see your recent activity, sign out other devices, or delete the account and all its data.
- **Owner view** (`/admin`): accounts with their role, records and last visit, recent activity across the app, rows per table and data-health checks (database response time, demo freshness, old sessions, sign-in lockouts). Owners can change roles. The demo account sees a read-only version with every other person's name and email hidden.
- **Activity log.** Every sign-in, sign-out and change through the API is written to `etl_activity` (what and when, never passwords, tokens or form contents). The newest 500 entries per account are kept, for 90 days.
- **When the database is away,** the sign-in page and every save say so plainly instead of failing silently, and requests time out after 25 seconds with a clear message.

### Colour

One primary button colour (the brand, solid, with white text at 4.5:1 contrast or better), green only for done or confirmed, amber for pending or needs a look, red only for errors and delete buttons, and calm white or grey for everything else. A test checks every brand colour against these rules.

### Data model

Shared tables: `etl_users` (email, name, password hash, `role` = member or owner, last seen), `etl_sessions` (token hash, expiry), `etl_login_attempts` and `etl_activity`. This app's own tables, each tied to an account:

| Table | Holds |
|---|---|
| `etl_stores` | Stores |
| `etl_products` | Products |
| `etl_datasets` | Datasets |
| `etl_pipelines` | Pipelines |
| `etl_runs` | Pipeline runs |

### API

| Method | Path | Who |
|---|---|---|
| GET, POST | `/api/datasets` | signed in, own records only |
| GET, PATCH, DELETE | `/api/datasets/:id` | signed in, own records only |
| GET | `/api/health` | public |
| GET, POST | `/api/pipelines` | signed in, own records only |
| PATCH, DELETE | `/api/pipelines/:id` | signed in, own records only |
| POST | `/api/preview` | signed in, own records only |
| GET, POST | `/api/products` | signed in, own records only |
| PATCH, DELETE | `/api/products/:id` | signed in, own records only |
| GET, POST | `/api/runs` | signed in, own records only |
| GET, DELETE | `/api/runs/:id` | signed in, own records only |
| GET | `/api/runs/:id/export` | signed in, own records only |
| GET, POST | `/api/stores` | signed in, own records only |
| PATCH, DELETE | `/api/stores/:id` | signed in, own records only |
| GET | `/api/account/export?format=json` or `?format=csv&table=<name>` | signed in, own records only |

## Outcome

Live with sample store data.

## Checks

`npm run lint`, `npm run format:check`, `npm run typecheck` (JSDoc type check) and `npm test` (unit tests of the calculations and of sign-in) run anywhere.
`npm run build && npm run test:smoke` starts the app against a Postgres `DATABASE_URL` and opens every page.
GitHub Actions runs all of these on every push.

## Run it on your own computer

You need Node.js 20 or newer and a Postgres database (a free Neon one works).

```bash
npm install
cp .env.example .env.local    # then put your connection string in it
npx next dev -p 3104
```

Open http://localhost:3104 and press **Explore the demo account**. The app creates its own tables on first use and builds the demo account the first time someone opens it.

## Deploy on Vercel + Neon

1. In Neon, create a project, press **Connect**, turn on **Connection pooling** and copy the connection string (the host has `-pooler` in it).
2. In Vercel, import this repository as a new project. Leave **Root Directory** empty; Next.js is detected automatically.
3. Add one environment variable, `DATABASE_URL`, with the Neon string, and deploy.

Sign-in uses the database, so no other key is needed. Optionally, set `ADMIN_EMAILS` (comma-separated account emails) to choose who gets the owner view. Optionally, set `ADMIN_EMAILS` (comma-separated account emails) to choose who gets the owner view. The app's tables have their own prefix, so it can share a database with my other apps.

## Code layout

```
app/              pages, server actions and API routes (Next.js App Router)
components/       this app's React components
lib/              this app's logic and database helpers
packages/core/    shared core: sign-in, database helper, charts, formatting and styles
```

`packages/core` is the same small library all ten of my data and venture apps use, copied in so this repo stands alone.

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
