
# Serendipity

Serendipity is an app that helps people find spontaneous activities nearby and meet new people in small groups. It's mainly for college students and young professionals who are new to a city, starting with San Francisco.

For Sprint 1, I built a prototype to test how people respond to activity recommendations, including activities outside their usual interests. I also started building the actual app, where users can create plans and discover plans made by others.

For Sprint 2, I added accounts, profiles, and joining plans, and deployed everything so it works outside my computer, including on phones.

The frontend uses React Native, Expo, TypeScript, and Expo Router. The backend uses FastAPI and PostgreSQL. Sign-in uses Supabase Auth.

**Live app:** https://serendipity-jvs2.vercel.app/

## Features

### Activity recommendations

This is the original prototype I built for user testing. It works without the backend and without an account.

- Users start by selecting 1–3 interests.
- The app recommends up to 6 activities from a dataset of 11 activities in San Francisco.
- Activities are classified as familiar, adjacent, or novel based on the user's selected interests. The algorithm tries to recommend 2 from each category and randomizes the order.
- These classifications aren't shown while users are making their decisions, since I don't want them to influence the testing results.
- Each activity shows its location, estimated cost, a Google Maps link, and a simulated group of people.
- Users can select "I'm in" or "Not today" for each activity.
- At the end, there's a researcher summary showing the activities, their classifications, the order they appeared in, and the user's decisions.

How the recommendations are chosen:

<img src="docs/images/diagram-3.png" alt="Recommendation algorithm: classify each activity as familiar, adjacent, or novel, take up to 2 from each, fill from leftovers, and shuffle" width="420">

The invitations and groups here are simulated for testing. Clicking "I'm in" doesn't join a real plan. The decisions are also only stored in memory for now.

### Accounts and profiles

- Users sign up with an email and password. Supabase sends a confirmation email (it often lands in spam, so the app says to check there).
- After their first sign-in, users go straight to setting up their profile: a display name, an optional bio, and up to 5 languages they speak (from a list of 20).
- People in the same plan can see each other's names and languages.
- The Profile tab shows the account, with buttons to edit the profile or sign out.

Viewing plans needs an account, because plans show people's names and where they'll meet. The recommendation flow stays public.

### Plans

**Create a plan**

Users can create a plan by entering:

- Title and optional description
- Location
- Date and time
- Group size (2–5 people, including the organizer)

Plans use San Francisco time and can only start between 9 AM and 7 PM. Both the frontend and backend validate this.

On the website (also in a phone's browser), there are date and time pickers and Google Places suggestions for locations in San Francisco.

**Explore plans**

The Plans tab shows "Your plans" (the ones you organize or joined) first, then other upcoming plans, ordered by start time, with a maximum of 50. Each card shows the date, the place, how many spots are left (or "Full"), the initials of who's going, and whether you're going or organizing.

**Joining, leaving, and cancelling**

- Anyone signed in with a profile can join a plan until it's full or has started.
- People can leave a plan before it starts. The organizer can't leave their own plan.
- The organizer can cancel a plan before it starts, after confirming. This removes it for everyone who joined.
- If two people try to take the last spot at the same time, only one gets it. The backend locks the plan's row while it counts.

**Home**

Signed-in users see their next 2 upcoming plans on Home, including ones they organize.

### Navigation

There are three tabs: Home, Plans, and Profile. On phones they're at the bottom. On wider screens (768 px and up), they become a top bar with the app name, like a website's menu. Sign in, sign up, and editing the profile open on top of the tabs, so going back returns to where you were.

The site can be added to a phone's home screen (Share → Add to Home Screen on iPhone). It then opens full-screen with the app's icon.

## Architecture

![Architecture: the Expo web app on Vercel, FastAPI on Render, Supabase Auth and PostgreSQL, and Google Places](docs/images/diagram-1.png)

The diagram sources are in [docs/diagrams.md](docs/diagrams.md).

The backend is inside `backend/`, separate from the Expo app.

The app sends HTTP requests to FastAPI. FastAPI validates the data using Pydantic and uses SQLAlchemy to interact with PostgreSQL.

**Sign-in.** The app signs users in with Supabase Auth and gets an access token (a JWT). It sends that token with every request to FastAPI. FastAPI checks the token's signature using Supabase's public keys, so the backend never needs a Supabase secret. A user's profile uses their Supabase user id as its id.

**Location suggestions.** The app sends the search text to FastAPI, which makes the request to Google Places. This keeps the Google API key on the backend instead of exposing it in the app.

### API endpoints

| Endpoint | What it does | Needs |
|---|---|---|
| `GET /health` | Checks that the API is running | Nothing |
| `GET /me` | Returns your profile (404 if it isn't set up yet) | Sign-in |
| `PUT /me` | Creates or updates your profile | Sign-in |
| `POST /plans` | Creates a plan, with you as the organizer | Sign-in + profile |
| `GET /plans` | Returns upcoming plans, ordered by time (max 50) | Sign-in |
| `GET /plans/{id}` | Returns one plan, including who's going | Sign-in |
| `DELETE /plans/{id}` | Cancels a plan (organizer only, before it starts) | Sign-in |
| `PUT /plans/{id}/participants/me` | Joins a plan | Sign-in + profile |
| `DELETE /plans/{id}/participants/me` | Leaves a plan | Sign-in |
| `GET /places/autocomplete?q=...` | Returns up to 5 location suggestions | Sign-in |

Errors use standard status codes: 401 without a valid token, 403 for things you're not allowed to do (like cancelling someone else's plan), 404 for missing plans, 409 when a plan is full or has started, and 422 for invalid input.

FastAPI also generates interactive API documentation:

- Deployed: https://serendipity-api-vshd.onrender.com/docs (the first visit can take about 30 seconds while the server wakes up)
- Locally: http://127.0.0.1:8000/docs, when the backend is running

## Database

I use PostgreSQL with SQLAlchemy. There are three tables, defined in `backend/app/models.py`:

- `profiles`: display name, bio, and languages. The id is the Supabase user id.
- `plans`: the plan details and its organizer.
- `plan_participants`: who joined which plan. The organizer is added as the first participant.

![The profiles, plans and plan_participants tables](docs/images/diagram-2.png)

The backend uses separate Pydantic schemas for requests and responses (like `PlanCreate` and `PlanRead`), so users can't set fields like `id`, `organizer_id`, or `created_at` themselves.

### Migrations

For Sprint 1, I used `Base.metadata.create_all()` to create the tables. In Sprint 2, I switched to Alembic, because I needed to add languages to a database that already had real users' profiles.

The migrations are in `backend/migrations/versions/`. To create the tables or apply new migrations:

```bash
cd backend
source .venv/bin/activate
alembic upgrade head
```

To change the schema, I edit `backend/app/models.py`, then:

```bash
# Generate a migration from the difference between the models and the database
alembic revision --autogenerate -m "describe the change"

# Review the generated file, then apply it
alembic upgrade head

# Check that the models and the database match
alembic check
```

Two rules I follow:

- Never edit a migration that has already been applied. Write a new one instead.
- Never run `alembic downgrade` on the hosted database. The first migration's downgrade drops every table.

## Running locally

You'll need:

- Node.js (I used Node 24)
- Python 3.11 or newer (I used Python 3.14)
- Docker Desktop
- A Supabase project for sign-in (the free plan is enough)

### 1. Run the frontend

From the project root:

```bash
npm install
npx expo start
```

Press `w` to open it in your browser, or scan the QR code using [Expo Go](https://expo.dev/go).

If the phone can't connect through the local network, you can try:

```bash
npx expo start --tunnel
```

You may need to sign in to your Expo account.

The recommendation prototype works without starting the backend.

### 2. Run PostgreSQL and FastAPI

From the project root:

```bash
cd backend

# Create your local environment file
cp .env.example .env

# Edit .env: set your own database password (the same one in POSTGRES_PASSWORD
# and DATABASE_URL) and your Supabase project URL

# Start PostgreSQL
docker compose up -d

# Set up Python
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Create or update the database tables
alembic upgrade head

# Start FastAPI
uvicorn app.main:app --reload
```

You can check whether PostgreSQL is running using:

```bash
docker compose ps
```

It should show the database as healthy. Docker keeps it running in the background, but FastAPI (`uvicorn`) stops when you close its terminal.

To stop PostgreSQL:

```bash
docker compose down
```

This keeps the stored data. Running `docker compose down -v` also deletes the database volume, so be careful with that.

### 3. Turn on plans and sign-in in the app

From the project root, open another terminal and run:

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```env
EXPO_PUBLIC_API_URL=http://127.0.0.1:8000
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_your-key-here
```

Then restart Expo:

```bash
npx expo start --web
```

With FastAPI and PostgreSQL running, the Plans tab and sign-in should now work.

A few things to know:

- Locally, this only works in the browser on the same computer. `127.0.0.1` on a phone means the phone itself, not my computer. To try it on a phone, use the deployed site.
- My local setup and the deployed site use the same Supabase project for sign-in, but different databases. So the same account needs a profile set up separately in each.
- After moving or adding screens, restart the Expo dev server so Expo Router picks up the new routes.

## Environment variables

I keep environment variables in `.env` files that are ignored by Git. Only the example files are committed.

| File | Variable | Purpose |
|---|---|---|
| `backend/.env` | `POSTGRES_USER` | PostgreSQL username |
| `backend/.env` | `POSTGRES_PASSWORD` | PostgreSQL password |
| `backend/.env` | `POSTGRES_DB` | Database name |
| `backend/.env` | `DATABASE_URL` | Database connection URL |
| `backend/.env` | `CORS_ORIGINS` | Frontend origins allowed to call FastAPI from a browser |
| `backend/.env` | `GOOGLE_MAPS_API_KEY` | Google Places API key, optional |
| `backend/.env` | `SUPABASE_URL` | Supabase project URL, used to get the public keys for checking tokens |
| `.env.local` | `EXPO_PUBLIC_API_URL` | URL of the FastAPI backend |
| `.env.local` | `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `.env.local` | `EXPO_PUBLIC_SUPABASE_KEY` | Supabase publishable key (public by design) |

A few things to keep in mind:

- FastAPI requires `DATABASE_URL` and `CORS_ORIGINS` to start. Without `SUPABASE_URL`, everything that needs sign-in returns 503 ("Authentication isn't configured").
- The PostgreSQL password must match in `POSTGRES_PASSWORD` and `DATABASE_URL`.
- Variables starting with `EXPO_PUBLIC_` are included in the frontend, so they should never contain passwords or secret keys. The Supabase publishable key is meant to be public. The Supabase secret (service-role) key isn't used anywhere in this project.
- The Google Places key stays in the backend. It's restricted to Places API (New).
- If the Google key isn't configured, the rest of the app still works, but location suggestions won't be available.
- Without `EXPO_PUBLIC_API_URL`, the app hides plans. Without the Supabase variables, sign-in is turned off.

## Tests

I added automated tests for both the frontend and backend.

From the project root:

```bash
# Frontend tests
npm test

# TypeScript checks
npx tsc --noEmit

# Lint
npm run lint

# Expo checks
npx expo-doctor
```

For the backend:

```bash
cd backend
source .venv/bin/activate
python -m pytest
```

The frontend tests cover the activity dataset, interest rules, the recommendation algorithm, date/time handling, form validation, sign-in and session storage, the API client (including timeouts and the server wake-up), join status and plan card labels, the language list, and Google Maps links.

The backend tests cover token checking, profiles and languages, plan creation, viewing plans, joining and leaving (including two people taking the last spot at the same time), cancelling, invalid input, database constraints, CORS, and the Google Places proxy.

Backend tests use a separate `serendipity_test` database so they don't affect development data. They create the tables directly from the models. Google requests and Supabase's public keys are mocked, so the tests don't make network calls.

## Deployment

| Part | Where | Notes |
|---|---|---|
| Frontend | Vercel | Static web build (`npx expo export -p web`, see `vercel.json`) |
| Backend | Render, free tier, Oregon | Root directory `backend`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/health` |
| Database | Supabase PostgreSQL | Connected through Supabase's session pooler (IPv4) |
| Sign-in and emails | Supabase Auth | Confirmation emails are sent through a Gmail account using custom SMTP |

### Environment variables in production

Only the names are listed here. The values are set in each service's dashboard.

- **Vercel:** `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY`. These are built into the app, so after changing one, redeploy without the build cache.
- **Render:** `DATABASE_URL` (the limited `serendipity_api` login), `CORS_ORIGINS` (the Vercel URL), `SUPABASE_URL`, `GOOGLE_MAPS_API_KEY`, `PYTHON_VERSION`.

### Security setup

- The backend connects as `serendipity_api`, a database login that can only read and write the three app tables. It can't delete profiles, change tables, or read Supabase's own tables. The admin login is only used for migrations.
- Supabase's Data API is turned off, and Supabase's default `anon`, `authenticated`, and `service_role` roles have no access to the app tables. Everything goes through FastAPI.
- Render serves the API over HTTPS and redirects HTTP to HTTPS. CORS only allows the Vercel site.
- Location suggestions need sign-in, so random visitors can't use up the Google quota.

### Deploying a change

Both Vercel and Render deploy automatically when I push to `main`. The order matters when the app depends on a backend change:

1. **Database first.** If there's a new migration, apply it to Supabase before pushing (see below).
2. **Backend next.** Push and wait until Render shows the deploy as live. A quick check is that the live `/docs` page shows the change.
3. **Frontend last.** The app should only go live once the backend it needs is there.

When a new table is added, the `serendipity_api` login also needs to be granted access to it (only what it needs), because it doesn't get access to new tables automatically.

### Applying migrations to Supabase

I keep the admin connection string in `backend/.env` as `PROD_DATABASE_URL`. To run a migration against Supabase, I set `DATABASE_URL` to it for that one command:

```bash
cd backend
source .venv/bin/activate

# 1. Print the SQL without running it, to review it
DATABASE_URL="$(grep '^PROD_DATABASE_URL=' .env | cut -d= -f2-)" alembic upgrade head --sql

# 2. Apply it
DATABASE_URL="$(grep '^PROD_DATABASE_URL=' .env | cut -d= -f2-)" alembic upgrade head

# 3. Check that the hosted database matches the models
DATABASE_URL="$(grep '^PROD_DATABASE_URL=' .env | cut -d= -f2-)" alembic check
```

### Rolling back

- **Frontend:** in Vercel, open an earlier deployment and promote it to production.
- **Backend:** in Render, open Events, find the last deploy that was live, and click Rollback.
- **Database:** there's no automatic rollback. To undo a schema change, I write a new migration that reverses it. I never run `alembic downgrade` on Supabase.

### Known behaviour

- **Cold starts:** Render's free tier stops the server after 15 minutes without requests. The next request wakes it, which took about 27 seconds when I measured it. The app wakes the server as soon as it opens, waits up to 60 seconds for requests, and shows a "waking up" message after 5 seconds.
- **Stuck deploys:** once, a Render deploy timed out after 15 minutes without printing anything. The same code started fine locally with Render's package versions, and redeploying fixed it. If it happens again, redeploy, and roll back if it keeps failing.
- **Emails in spam:** confirmation emails come from a Gmail address, so they often land in spam.

## Current limitations

There are still several things I want to work on:

- **No notifications:** people aren't told when someone joins their plan or when a plan they joined is cancelled. A cancelled plan just disappears.
- **No forgot-password flow yet.**
- **Emails go to spam:** fixing this properly needs my own domain and an email provider.
- **Cold starts:** the first request after 15 idle minutes takes about 30 seconds on Render's free tier.
- **Recommendation data is still local:** the recommendation flow uses the 11 curated activities, not the plans stored in PostgreSQL.
- **No permanent recommendation history:** users' decisions are cleared if they reload the app.
- **Profile updates replace the whole profile:** an old open tab that saves the profile could overwrite newer changes.
- **Plans that already happened** aren't shown anywhere.
- **Native app:** the app is used through the website (also on phones). In the native app (Expo Go), the date and time fields are plain text inputs.

## Project structure

```text
src/
  app/              Expo Router screens
    (tabs)/         The three tabs: (home), plans, account (shown as Profile)
  api/              API client for FastAPI
  auth/             Supabase sign-in, session storage, auth state
  components/       Shared UI components (plan card, tab bars, buttons...)
  constants/        Theme colors and navigation settings
  data/             Curated activities
  plans/            Plan form validation, SF time, join status
  preferences/      Onboarding preferences and rules
  profiles/         Language list
  recommendation/   Recommendation algorithm
  types/            Shared TypeScript types
  utils/            Small helpers (Google Maps links)

public/             Web manifest and home-screen icons
tests/              Frontend Jest tests

backend/
  app/              FastAPI routes, models, schemas, auth and config
  migrations/       Alembic migrations
  tests/            Backend pytest tests
  compose.yaml      PostgreSQL Docker setup

docs/               Diagram sources and images
```
