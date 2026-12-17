# EasyRide

EasyRide contains a React/Vite frontend and a Node.js/Express API. The API uses Prisma ORM with PostgreSQL for accounts, roles, vehicles, bookings, contact messages, and public website settings.

## Start locally

1. Configure `backend/.env` from `backend/.env.example` with the Neon pooled and direct PostgreSQL URLs and a private `AUTH_JWT_SECRET` (at least 32 characters).
2. From `backend`, run `npm install`, `npm run db:generate`, `npm run db:migrate`, and `npm run build`.
3. Start the API with `npm run dev` in `backend`.
4. In a second terminal, run `npm install` and `npm run dev` from `frontend`.
5. Create your administrator account as described in [backend/README.md](backend/README.md). Customers register through the EasyRide modal.

Vite proxies `/api` requests to `http://localhost:4000` during development. Production always uses the same-origin `/api` path, and `frontend/vercel.json` proxies those requests to the backend. Allow `https://easyride1.vercel.app` in the backend's `FRONTEND_ORIGINS` setting.

## Deploy to Vercel

Deploy two Vercel projects from this repository: use `backend` as the API project's Root Directory and `frontend` as the web project's Root Directory. The frontend SPA rewrite and Express/Prisma build entry are configured in each directory's `vercel.json`. Follow [backend deployment setup](backend/README.md#deploy-to-vercel) for the production environment variables and migration step.
