# Heatly website

The Heatly app as a website: works in any browser, adapts from phone to desktop, and installs on a phone's
Home Screen. Hosted on Cloudflare Pages at **https://heatly.pages.dev** (free tier), deployed by GitHub Actions.

**Stack:** React 19 · TypeScript · Vite · Tailwind CSS · TanStack Query · Cloudflare Pages Functions

## How it fits together

```
Browser ──► heatly.pages.dev (Pages + /api function)
              ├─ /           → the React app (static files)
              └─ /api/*      → forwarded to https://emodul.eu/api/v1/*
```

eModul's API doesn't allow calls from web pages on other sites (CORS), so the Pages Function forwards them. It only
talks to `emodul.eu/api/v1`, allows GET/POST/PUT only, and stores nothing. The browser keeps only eModul's
sign-in token, never the password.

## One-time Cloudflare setup

1. Create a free account at **cloudflare.com**.
2. Copy your **Account ID**: Cloudflare dashboard › *Workers & Pages* › right-hand side, or *Account home* › ⋯ › *Copy account ID*.
3. Create an **API token**: *My Profile* › *API Tokens* › *Create Token* › template **Edit Cloudflare Workers** › *Continue* › *Create*. Copy it.
4. In GitHub: repo **Settings › Secrets and variables › Actions › New repository secret**, add
   - `CLOUDFLARE_API_TOKEN` = the token
   - `CLOUDFLARE_ACCOUNT_ID` = the account ID
5. **Actions › Deploy website › Run workflow**. When it finishes, the log shows the site address
   (`https://heatly.pages.dev`).

After that, every push to `main` that changes `web/` deploys automatically.

## Install on iPhone

Open the site in **Safari** › **Share** › **Add to Home Screen**. It opens full-screen with its own icon.
On Android (Chrome): menu › **Install app**.

## Work on it

```
cd web
npm install
npm run dev        # local site at http://localhost:5173 (/api is proxied to eModul)
npm run build      # typecheck + production build
npm run deploy     # build and deploy from your own computer (needs `npx wrangler login`)
```

## Layout

```
functions/api/[[path]].ts  the /api proxy (Cloudflare Pages Function)
src/api/                 eModul client, types, response parsing
src/lib/                 session (sign-in), data hooks (TanStack Query), tiny router
src/components/          Shell (sidebar / tab bar), Dial, RoomCard, RoomPanel, ControllerPicker
src/pages/               Login, Home, Room, History, Alerts, Settings
public/                  icon, web manifest (PNG icons are generated at build time)
```

## Notes

- eModul's public demo account (`test` / `test`) is read-only: you can look at everything, but changes are refused.
- Schedules and controller menus follow eModul's API documentation; menu item types that need special editors
  (weekly correction tables, heating curves, data tables) are shown read-only.
- The alert list format isn't documented by eModul, so it's parsed loosely.
