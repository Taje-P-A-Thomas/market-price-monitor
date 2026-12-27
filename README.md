# Market Price Monitor

![CI](https://github.com/Taje-P-A-Thomas/market-price-monitor/actions/workflows/ci.yml/badge.svg)

Turn messy scraped price feeds into numbers you can trust, with a cleaning pipeline, outlier detection and a price dashboard.

**Live demo:** https://taje-etl-market-monitor.vercel.app  
**Portfolio pillar:** Data & Governance  
**More of my work:** [all projects](https://github.com/Taje-P-A-Thomas?tab=repositories)

![Screenshot](docs/screenshot.jpg)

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
| **Architecture** | Browser → Next.js 15 App Router on Vercel (React Server Components and Server Actions) → CSV ingest, cleaning pipeline and outlier detection (ETL) → shared core: cookie sessions with scrypt-hashed passwords → Neon Postgres (own table prefix) |

## Accessibility and quality

- Every field has a name a screen reader reads out, including the fields inside tables.
- A "Skip to content" link, a clear keyboard focus ring, and dialogs that keep focus inside until you close them.
- Text colours meet contrast guidelines, and buttons are at least 40 px tall on phones.
- Loading, error and "page not found" screens, so nothing ever shows a blank page.
- A share image and preview text for links posted in chats and social apps.
- Security headers (HSTS, no-sniff, frame and referrer rules) on every response.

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

Sign-in uses the database, so no other key is needed. The app's tables have their own prefix, so it can share a database with my other apps.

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
