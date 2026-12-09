# Glowwy: Skin Care Management System

A full-stack **DBMS course project**: a normalized PostgreSQL database (25 tables, 3NF)
behind an Express REST API and a Next.js web app called **Glowwy**, "your personal
skincare assistant".

Users take a skin quiz, find matching products, follow a morning and night routine,
keep a skin journal, shop (wishlist, cart, cash-on-delivery orders), book
appointments, and ask the **Glowwy Assistant**, an AI chat. An admin manages the
catalog, users, orders, appointments, and journal entries flagged for review.

> This is not a medical system. It stores what users report and gives general skincare
> information only. It never diagnoses or prescribes.

## Features

| Area | What it does |
|------|--------------|
| Welcome | Splash screen, 3-slide onboarding, Get Started / Log In |
| Accounts | Sign up / log in with **email or phone**, "Remember me" (30-day cookie), forgot password (the clinic resets it), change password |
| Skin quiz | 5 steps: skin type, concerns, sensitivity + goal + monthly budget (৳), allergies, review. Results page with Edit links |
| Home | Greeting, skin card, quick links, today's morning checklist, evening card, products recommended for your skin and budget |
| Product finder | Most used / Less used / All, category chips, price range, skin type, concerns, 6 sort orders, badges (Best seller, Top rated, Gentle pick, Popular), allergy warnings |
| Product page | Size, Best for, key ingredients, precautions, Add to Wishlist / Routine / Cart / cabinet |
| Routine tracker | Morning / Night tabs, % complete, tick steps for today or the last 7 days, Mark as Done, streak, add a whole routine to the cart |
| Skin journal | Day strip, mood, Low/Med/High observations, notes, progress photo, "ask the clinic to review", chart and history |
| Glowwy Assistant | Chat that knows your profile, allergies and routines; suggestions; uses Claude when configured, built-in answers otherwise |
| Shop | Wishlist, cart, checkout (cash on delivery), order tracking and cancellation |
| Also kept | Product cabinet, routine builder, appointments, full skin profile |
| Admin | Dashboard (users, products, orders, revenue, 14-day chart), products (size, stock, precautions, concerns), categories, users (reset password), orders, journal moderation, appointments, audit log |

| Layer    | Technology |
|----------|------------|
| Frontend | Next.js (App Router) + TypeScript + Tailwind CSS |
| Backend  | Node.js + Express + TypeScript, `pg` driver with raw SQL (no ORM) |
| Database | PostgreSQL (local for development, Supabase when deployed) |
| Hosting  | Vercel (frontend), Render (backend), Supabase (database) |

## Project status

| Phase | Status |
|-------|--------|
| 1. Project setup | Done |
| 2. Database: migrations, constraints, indexes, views, functions, triggers, seed | Done |
| 3–5. Backend API: auth, user features, admin | Done |
| 6. Frontend (Next.js): all user and admin pages | Done |
| Glowwy redesign: quiz, finder, tracker, journal, shop, assistant, moderation | Done: 68 backend and 19 frontend tests passing |
| 7–9. Deployment and final verification | To do |

## Repository layout

```
backend/     Express + TypeScript API (routes -> repositories (SQL) -> PostgreSQL)
database/    migrations/ (numbered .sql files) and seed/ (reference + demo data)
frontend/    Next.js + Tailwind app
docs/        proposal.html (project proposal)
```

## Run it locally

Requirements: Node.js 20+ and PostgreSQL 15+.

```bash
# 1. Create the databases (psql or pgAdmin)
CREATE DATABASE scms;
CREATE DATABASE scms_test;

# 2. Backend
cd backend
npm install
cp .env.example .env        # then edit: database password, JWT_SECRET, seed passwords
npm run db:migrate          # create all tables, views, functions, triggers
npm run db:seed             # load categories, products and demo accounts
npm run dev                 # API on http://localhost:5000/api

# 3. Tests (uses scms_test, rebuilt from empty each run)
npm test

# 4. Frontend (in a second terminal)
cd frontend
npm install
cp .env.example .env.local  # BACKEND_URL=http://localhost:5000
npm run dev                 # open http://localhost:3000
npm test                    # frontend tests
```

**Shortcut:** from the project root, `npm install` once, then `npm run dev` starts
the API and the website together. Both must be running: if only the website runs,
pages show "Cannot reach the API server".

The browser only talks to the Next.js site. Requests to `/api/*` are forwarded to
the Express API (see `frontend/next.config.ts`), so the login cookie is httpOnly and
first-party, both locally and when deployed.

`npm run db:reset` drops everything and rebuilds from scratch (development only).

### Glowwy Assistant (optional AI)

The chat works without any setup, using built-in answers drawn from the database.
To use Claude instead, give the backend Claude API credentials, then restart it:

```bash
ant auth login                    # easiest on your own machine: sign in with the browser
# or put a key from console.anthropic.com in backend/.env:
ANTHROPIC_API_KEY=sk-ant-...
```

- The default model is Claude Opus 5.5 (`claude-opus-5-5`); set `ANTHROPIC_MODEL` to change it.
  API calls are billed to your Anthropic account.
- `ASSISTANT_PROVIDER=builtin` forces the free built-in answers (the tests use this).
- If Claude is unreachable, the app falls back to the built-in answers automatically.

### Demo accounts (after seeding)

| Role  | Email | Password |
|-------|-------|----------|
| Admin | value of `SEED_ADMIN_EMAIL` (default `admin@scms.local`) | value of `SEED_ADMIN_PASSWORD` in `backend/.env` |
| User  | `ayesha@example.com`, `rahim@example.com`, `nadia@example.com` (or phones `01711000001`, `01711000002`, `01711000003`) | value of `SEED_DEMO_PASSWORD` in `backend/.env` |

All products and brands in the seed data are fictional. Product pictures are drawn in SVG; there are no photos.

## DBMS concepts demonstrated

| Concept | Where |
|---------|-------|
| 3NF normalization | Ingredients and skin types in junction tables, not comma lists |
| PK / FK / UNIQUE / CHECK / NOT NULL | Every table; see `database/migrations` |
| 1:1, 1:N, M:N relationships | users–skin_profiles, users–routines, products–ingredients |
| Indexes, including partial unique indexes | `011_indexes.sql`; no double booking in `009_appointments.sql`; one phone per account in `014_glowwy.sql` |
| Views | `vw_product_catalog`, `vw_user_dashboard`, `vw_admin_stats` |
| Functions | `fn_allergy_conflicts`, `fn_user_skin_score_trend` (LAG window function) |
| Triggers | `updated_at`, past-date guard, audit log of appointment and order status changes, automatic journal flagging (`flag_journal_entry`) |
| Transactions | Routine + steps, product + ingredients, step reorder with a DEFERRABLE constraint, skin quiz (profile + concerns + allergies), checkout |
| Row locking | `SELECT ... FOR UPDATE` before changing routine steps, appointment or order status, and at checkout so two buyers cannot take the last item |
| Window functions | `NTILE` (most/less used), `RANK` (best sellers), `ROW_NUMBER` (routine streaks with gaps-and-islands), `SUM() OVER` (cart total), `MODE() WITHIN GROUP` (usual mood) |
| Joins and aggregates | LEFT JOIN, GROUP BY, HAVING, COUNT(DISTINCT), AVG, FILTER, LATERAL, `generate_series` (orders per day) |
| Binary data | Journal photos in a `BYTEA` column with size and type CHECKs |
| SQL injection safety | Every query is parameterized (`$1`, `$2`) |
