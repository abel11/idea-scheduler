# Idea Scheduler

A local TypeScript web app that connects to your Google Calendar, suggests open time slots based on your preferences, and schedules calendar events when you want to work on an idea. Optionally auto-declines meeting invites that conflict with protected focus time.

## Prerequisites

- Node.js 18+
- A Google Cloud project with Calendar API enabled and OAuth credentials

## Google Cloud Setup

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project (or select an existing one).
3. Enable the **Google Calendar API**:
   - APIs & Services → Library → search "Google Calendar API" → Enable.
4. Configure the **OAuth consent screen**:
   - APIs & Services → OAuth consent screen.
   - Choose **External**, fill in app name and your email.
   - Add your Google account under **Test users** (required while app is in Testing mode).
   - Add scopes:
     - `https://www.googleapis.com/auth/calendar.events`
     - `https://www.googleapis.com/auth/calendar.freebusy`
5. Create **OAuth 2.0 credentials**:
   - APIs & Services → Credentials → Create Credentials → OAuth client ID.
   - Application type: **Web application**.
   - Authorized redirect URI: `http://localhost:3001/auth/google/callback`
   - Copy the Client ID and Client Secret.

## Local Setup

1. Clone or open this project, then install dependencies:

```bash
npm install
npm install --prefix server
npm install --prefix client
```

2. Copy the environment file and add your credentials:

```bash
cp .env.example .env
```

Edit `.env`:

```
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
PORT=3001
CLIENT_URL=http://localhost:5173
```

3. Start the app:

```bash
npm run dev
```

This runs the Express backend on `http://localhost:3001` and the Vite frontend on `http://localhost:5173`.

## First Run

1. Open `http://localhost:5173` in your browser.
2. Click **Connect Calendar** and complete Google OAuth.
3. Go to **Preferences** and set your preferred days, hours, and session length.
4. On **New Idea**, enter an idea title, click **Find times**, pick a slot, and click **Schedule session**.
5. (Optional) In **Settings**, turn on **Automated decline** so pending invites that conflict with idea sessions (and optionally your preferred hours) are declined while the server is running.

Your refresh token is stored locally in `server/.tokens.json` (gitignored). You should stay connected across restarts.

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/auth/google` | Start OAuth flow |
| GET | `/auth/google/callback` | OAuth callback |
| GET | `/auth/status` | `{ connected: boolean }` |
| GET/PUT | `/api/preferences` | Read/update time preferences |
| POST | `/api/ideas/suggest-slots` | Suggest open calendar slots |
| POST | `/api/ideas/schedule` | Create a calendar event |
| POST | `/api/decline/run` | Run auto-decline once (works even if the toggle is off) |
| GET | `/api/decline/log` | Recent auto-declined invites |

## Automated decline

When enabled in Settings:

1. The server polls about every 5 minutes (and also right after you schedule an idea session).
2. It finds pending invites (`needsAction`) in your lookahead window.
3. It declines invites that overlap protected time:
   - Always: events titled `Work on idea: …` created by this app
   - Optionally: your preferred days/hours
4. Declines include your configured RSVP comment and are logged under `server/data/decline-log.json`.

**Note:** Auto-decline only runs while this local server is up. Use **Run now** in Settings to check immediately.

## Troubleshooting

**Redirect URI mismatch** — Ensure the redirect URI in Google Cloud exactly matches `http://localhost:3001/auth/google/callback`.

**Access blocked / consent screen** — Add your Google account as a test user on the OAuth consent screen.

**Not connected after restart** — Delete `server/.tokens.json` and reconnect. Make sure `prompt=consent` ran once so a refresh token was issued.

**No slots found** — Widen your preferred hours/days or check that your calendar isn't fully booked in the lookahead window (default 7 days).

**Missing credentials error** — Verify `.env` exists at the project root with valid `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

## Project Structure

```
idea-scheduler/
├── client/          # Vite + React + Tailwind frontend
├── server/          # Express + Google Calendar API backend
├── .env.example
└── package.json     # Root scripts (npm run dev)
```

## Security Notes

- Never commit `.env` or `server/.tokens.json`.
- This app is designed for local personal use only.
- Keep the OAuth consent screen in Testing mode unless you publish the app for broader use.
