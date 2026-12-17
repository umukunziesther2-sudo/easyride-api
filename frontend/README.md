# EasyRide frontend

React and Vite frontend for the EasyRide rental platform. Authentication, vehicles, bookings, contact messages, website content, and platform settings are served by the Node.js/Express API and persisted in PostgreSQL.

## Run locally

1. Configure and start the API by following [`../backend/README.md`](../backend/README.md).
2. In this folder, run `npm install` and `npm run dev`.
3. Vite proxies `/api` calls to `http://localhost:4000` by default. Set `VITE_EASYRIDE_API_URL` only when the API is hosted at a different base path.

No demo fleet or inquiry data is seeded. Admins and renters add real listings through their dashboards; the public catalog reflects the same database records.

Create a production build with `npm run build`. The homepage's decorative hero and gallery photography use remote image URLs; vehicle listing images are provided by each real listing.

## Deploy to Vercel

Create a Vercel project from this repository with Root Directory `frontend`. Vercel detects Vite and serves the `dist` build. The included `vercel.json` preserves direct navigation and refreshes on `/cars/:id`, `/account`, `/admin`, and `/renter`.

Production builds always call the same-origin `/api` path. The first Vercel rewrite proxies `/api/*` to `https://easyride2.vercel.app/api/*`, before the SPA fallback. This keeps requests and session cookies on the frontend origin, even if an old `VITE_EASYRIDE_API_URL` value remains in Vercel settings.
