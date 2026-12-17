# EasyRide Node.js API

The backend is a Node.js API built with Express 5, Prisma ORM 7, and PostgreSQL. User passwords are hashed with bcryptjs. Sign-in issues a seven-day HttpOnly cookie; the browser never stores passwords or trusted roles in localStorage. Public registration creates customer accounts. Renter registration is available through the separate vehicle-owner registration page. Admin accounts are provisioned from the server, not from public registration.

## Setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL`, `DIRECT_URL`, and a private `AUTH_JWT_SECRET` with at least 32 characters. Keep `.env` out of source control.
   - Use Neon’s pooled connection URL for `DATABASE_URL`.
   - Use the matching direct connection URL for `DIRECT_URL`, which Prisma uses for schema migrations.
2. Install and prepare the API:

   ```powershell
   npm install
   npm run db:generate
   npm run db:migrate
   npm run build
   ```

3. Start the API in development with `npm run dev` (rebuild after changing backend code). For production, run `npm start`. It listens on port 4000 by default.
4. Start the frontend from `frontend` with `npm install` and `npm run dev`. Vite proxies `/api` to the Express server.

## Deploy to Vercel

Deploy this repository as two Vercel projects that point to the same Git repository:

1. **API project:** set Root Directory to `backend`. `backend/vercel.json` runs `npm run build`; the Vercel entry at `backend/server.js` serves the compiled Express app so the Prisma 7 TypeScript client is compiled before the function loads.
2. **Frontend project:** set Root Directory to `frontend`. Vercel builds the Vite app into `dist`; `frontend/vercel.json` sends direct page requests such as `/cars/:id`, `/account`, and `/admin` to the SPA entry point.

Set these environment variables in the API project for Production and Preview:

- `DATABASE_URL`: Neon pooled connection string.
- `DIRECT_URL`: Neon direct connection string. The Prisma build step reads it when generating the client; use it for migrations as well.
- `AUTH_JWT_SECRET`: a private random value of at least 32 characters.
- `FRONTEND_ORIGINS`: the exact frontend origins, comma-separated, with no trailing slash.
- `AUTH_COOKIE_SAME_SITE`: `lax` when the frontend and API use the same site (recommended, for example `easyride.com` and `api.easyride.com`). Use `none` only when the browser must send the cookie cross-site; production cookies are automatically marked Secure.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` for vehicle photo uploads.

The deployed frontend always calls its same-origin `/api` path and proxies those requests to `https://easyride2.vercel.app/api/*` through `frontend/vercel.json`. Set `FRONTEND_ORIGINS=https://easyride1.vercel.app` in the API's Vercel environment settings.

Apply schema migrations separately with `npm run db:deploy` from `backend` before switching production traffic. Do not run schema migrations when a function starts. For reliable cookie authentication, use frontend and API custom domains under the same parent site, or proxy `/api` through the frontend origin.

## API documentation

With the API running, open [Swagger UI](http://localhost:4000/api/docs) or fetch the OpenAPI 3.0 document at [http://localhost:4000/api/openapi.json](http://localhost:4000/api/openapi.json). JSON responses include a readable `message`; failed requests also retain an `error` field. Protected routes accept either the HttpOnly session cookie or a Bearer JWT. In Swagger, call `POST /auth/login` (or a registration endpoint), copy `token` from the response, choose **Authorize**, and paste the token value without the `Bearer ` prefix. The API also sets the session cookie automatically.

The password-reset endpoint is documented with its current `503` response. It stays disabled until verified email delivery is configured, so the API does not expose an unsafe password-reset token flow.

Cloudinary credentials belong in the backend `.env` as `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. They are server-only and are not needed for authentication.

Dashboard and public-site data are stored in PostgreSQL. No vehicle or inquiry sample records are seeded; add the first vehicle from Admin Dashboard → Cars / Fleet. Existing browser-seeded inventory and inquiry cache keys are cleared when the frontend loads.

## Provision the first administrator

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12–72 characters), and optionally `ADMIN_NAME` in the ignored `.env` file, then run:

```powershell
npm run admin:create
```

The command creates or updates that database account as an active admin. Remove `ADMIN_PASSWORD` from `.env` after provisioning. There are no built-in demo admin credentials. Existing browser-only demo users are not accepted by the API.

## Authentication and account endpoints

- `POST /api/auth/register` — create and sign in a customer.
- `POST /api/auth/register-renter` — create and sign in a renter account.
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` — sign in, sign out, and restore the cookie session.
- `PUT /api/auth/profile` — edit profile details and optionally change the password after confirming the current password.
- `GET /api/admin/users`, `POST /api/admin/users`, `PATCH /api/admin/users/:id` — admin-only user creation, profile/password edits, and role/status management.
- `POST /api/bookings`, `GET /api/bookings/mine` — save booking requests and load a signed-in customer’s history.
- `GET`, `PATCH`, and `DELETE /api/bookings` — protected admin and renter booking management. Renters can only decide pending requests assigned to their account; admins can manage all requests.
- `GET /api/cars`, `GET /api/cars/:id` — public database-backed fleet listings.
- `POST /api/cars`, `PUT /api/cars/:id`, `DELETE /api/cars/:id`, `POST /api/cars/upload` — protected admin/renter inventory management and Cloudinary image upload.
- `GET`, `PUT /api/site-config` — public site content/settings, with admin-only updates.
- `POST /api/contact`, `GET /api/contact/mine` — save public contact messages and load a signed-in customer’s messages.
- `GET /api/contact`, `PATCH /api/contact/:id`, `DELETE /api/contact/:id` — admin-only contact message management.
- `GET /api/health` — API health check.

The complete interactive route reference is maintained in the OpenAPI specification served at `/api/openapi.json`; Swagger UI at `/api/docs` is the primary API reference.

The Forgot Password view explains that reset is unavailable until a verified email delivery service is configured; the API does not allow password changes based only on an email address.
