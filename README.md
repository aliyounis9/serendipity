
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

The invitations and groups here are simulated for testing. Clicking "I'm in" doesn't join a real plan, and the decisions are only stored in memory.

### Accounts and profiles

- Users sign up with an email and password and confirm their email.
- After their first sign-in, they set up a profile: a display name, an optional bio, and up to 5 languages they speak.
- People in the same plan can see each other's names and languages.

Viewing plans needs an account, because plans show people's names and where they'll meet. The recommendation flow stays public.

### Plans

**Create a plan** with a title, optional description, location, date and time, and group size (2–5 people, including the organizer). Plans use San Francisco time and can only start between 9 AM and 7 PM. Both the frontend and backend validate this. On the website, there are date and time pickers and Google Places suggestions for locations.

**Explore plans** in the Plans tab: your own plans first, then other upcoming plans, ordered by start time. Each card shows the date, the place, how many spots are left, and who's going.

**Join, leave, and cancel:**

- Anyone with a profile can join a plan until it's full or has started.
- People can leave a plan before it starts. The organizer can't leave their own plan.
- The organizer can cancel a plan before it starts. This removes it for everyone who joined.
- If two people try to take the last spot at the same time, only one gets it. The backend locks the plan's row while it counts.

Signed-in users also see their next upcoming plans on Home.

### Navigation

The app has three tabs: Home, Plans, and Profile. They're at the bottom on phones and become a top bar on wider screens.

## Architecture

![Architecture: the Expo web app on Vercel, FastAPI on Render, Supabase Auth and PostgreSQL, and Google Places](docs/images/diagram-1.png)

The diagram sources are in [docs/diagrams.md](docs/diagrams.md).

The app sends HTTP requests to FastAPI, which validates the data using Pydantic and uses SQLAlchemy to interact with PostgreSQL.

**Sign-in.** The app signs users in with Supabase Auth and sends the access token (a JWT) with every request. FastAPI checks the token with Supabase's public keys, so the backend never needs a Supabase secret.

**Location suggestions.** The app sends the search text to FastAPI, which calls Google Places. This keeps the Google API key on the backend.

### API endpoints

| Endpoint | What it does | Needs |
|---|---|---|
| `GET /health` | Checks that the API is running | Nothing |
| `GET /me` | Returns your profile | Sign-in |
| `PUT /me` | Creates or updates your profile | Sign-in |
| `POST /plans` | Creates a plan | Sign-in + profile |
| `GET /plans` | Returns upcoming plans (max 50) | Sign-in |
| `GET /plans/{id}` | Returns one plan, including who's going | Sign-in |
| `DELETE /plans/{id}` | Cancels a plan (organizer only) | Sign-in |
| `PUT /plans/{id}/participants/me` | Joins a plan | Sign-in + profile |
| `DELETE /plans/{id}/participants/me` | Leaves a plan | Sign-in |
| `GET /places/autocomplete?q=...` | Returns up to 5 location suggestions | Sign-in |

Interactive API docs are at https://serendipity-api-vshd.onrender.com/docs (the first visit can take about 30 seconds while the server wakes up), or http://127.0.0.1:8000/docs locally.

## Database

There are three tables, defined in `backend/app/models.py`:

- `profiles`: display name, bio, and languages. The id is the Supabase user id.
- `plans`: the plan details and its organizer.
- `plan_participants`: who joined which plan. The organizer is the first participant.

![The profiles, plans and plan_participants tables](docs/images/diagram-2.png)

For Sprint 1, I used `create_all()` to create the tables. In Sprint 2, I switched to Alembic migrations (`backend/migrations/`), because I needed to change a database that already had real users' profiles. I never edit a migration once it's applied, and I never run `alembic downgrade` on the hosted database.

## Running locally

You'll need Node.js (I used Node 24), Python 3.11 or newer (I used 3.14), Docker Desktop, and a Supabase project for sign-in (the free plan is enough).

### 1. Run the frontend

From the project root:

```bash
npm install
npx expo start
```

Press `w` to open it in your browser, or scan the QR code using [Expo Go](https://expo.dev/go). The recommendation prototype works without the backend.

### 2. Run PostgreSQL and FastAPI

```bash
cd backend

# Create your local environment file, then edit it: set your own database
# password (the same in POSTGRES_PASSWORD and DATABASE_URL) and SUPABASE_URL
cp .env.example .env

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

`docker compose down` stops PostgreSQL and keeps the data. `docker compose down -v` also deletes it.

### 3. Turn on plans and sign-in in the app

From the project root:

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```env
EXPO_PUBLIC_API_URL=http://127.0.0.1:8000
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_your-key-here
```

Then restart Expo with `npx expo start --web`.

Locally, plans only work in the browser on the same computer, because `127.0.0.1` on a phone means the phone itself. My local setup and the deployed site share Supabase accounts but not databases, so the same account needs a profile in each.

## Environment variables

Environment variables are in `.env` files that are ignored by Git. Only the example files are committed.

| File | Variable | Purpose |
|---|---|---|
| `backend/.env` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Local PostgreSQL in Docker |
| `backend/.env` | `DATABASE_URL` | Database connection URL |
| `backend/.env` | `CORS_ORIGINS` | Frontend origins allowed to call FastAPI from a browser |
| `backend/.env` | `GOOGLE_MAPS_API_KEY` | Google Places API key, optional |
| `backend/.env` | `SUPABASE_URL` | Supabase project URL, for checking tokens |
| `.env.local` | `EXPO_PUBLIC_API_URL` | URL of the FastAPI backend |
| `.env.local` | `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `.env.local` | `EXPO_PUBLIC_SUPABASE_KEY` | Supabase publishable key |

- Variables starting with `EXPO_PUBLIC_` are built into the app, so they must never contain secrets. The Supabase publishable key is public by design. The Supabase secret key isn't used anywhere.
- The Google key stays in the backend and is restricted to Places API (New). Without it, everything works except location suggestions.
- Without `EXPO_PUBLIC_API_URL`, the app hides plans. Without the Supabase variables, sign-in is turned off.

## Tests

```bash
# Frontend tests, type checks, and lint (from the project root)
npm test
npx tsc --noEmit
npm run lint

# Backend tests
cd backend
source .venv/bin/activate
python -m pytest
```

The frontend tests cover the recommendation algorithm and its data, form validation and SF time handling, sign-in, the API client, and plan labels.

The backend tests cover token checking, profiles, creating and viewing plans, joining and leaving (including two people taking the last spot at once), cancelling, invalid input, database constraints, and the Google Places proxy. They use a separate `serendipity_test` database and mock Google and Supabase, so they make no network calls.

## Deployment

| Part | Where |
|---|---|
| Frontend | Vercel (static web build, see `vercel.json`) |
| Backend | Render free tier, root directory `backend`, health check `/health` |
| Database | Supabase PostgreSQL, through the session pooler |
| Sign-in and emails | Supabase Auth, sending confirmation emails through Gmail |

Production environment variables are set in each dashboard. Vercel has the three `EXPO_PUBLIC_` variables. Render has `DATABASE_URL`, `CORS_ORIGINS`, `SUPABASE_URL`, `GOOGLE_MAPS_API_KEY`, and `PYTHON_VERSION`.

**Security**

- The backend connects as `serendipity_api`, a database login that can only read and write the three app tables. The admin login is only used for migrations.
- Supabase's Data API is turned off, so the app tables can't be reached through Supabase's public API. The app goes through FastAPI.
- The API is only served over HTTPS, and CORS only allows the deployed site.
- Location suggestions need sign-in, so visitors can't use up the Google quota.

**Deploying a change.** Vercel and Render deploy automatically when I push to `main`. When a change touches the database, I apply the migration to Supabase first (after reviewing its SQL with `alembic upgrade head --sql`), then wait for the backend to be live, and only then release the frontend that depends on it. New tables also need access granted to `serendipity_api`.

**Rolling back.** Vercel and Render can both go back to an earlier deployment from their dashboards. The database can't: to undo a schema change, I write a new migration that reverses it.

## Current limitations

- **Cold starts:** Render's free tier stops the server after 15 idle minutes, and waking it took about 27 seconds when I measured it. The app shows a "waking up" message while it waits.
- **No notifications:** people aren't told when someone joins their plan or when a plan they joined is cancelled.
- **Emails go to spam:** they're sent from a Gmail address. Fixing this needs my own domain and an email provider.
- **No forgot-password flow yet.**
- **Recommendations use local data:** the 11 curated activities, not the plans in PostgreSQL, and decisions are lost on reload.
- **Native app:** the app is used through the website. In Expo Go, the date and time fields are plain text inputs.

## Project structure

```text
src/
  app/              Expo Router screens, with the tabs in (tabs)/
  api/              API client for FastAPI
  auth/             Supabase sign-in and session storage
  components/       Shared UI components
  constants/        Theme colors and navigation settings
  data/             Curated activities
  plans/            Plan form validation, SF time, join status
  preferences/      Onboarding preferences and rules
  profiles/         Language list
  recommendation/   Recommendation algorithm
  types/            Shared TypeScript types
  utils/            Small helpers

public/             Web manifest and home-screen icons
tests/              Frontend Jest tests

backend/
  app/              FastAPI routes, models, schemas, auth and config
  migrations/       Alembic migrations
  tests/            Backend pytest tests
  compose.yaml      PostgreSQL Docker setup

docs/               Diagram sources and images
```
