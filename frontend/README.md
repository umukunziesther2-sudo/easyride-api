# EasyRide frontend

React homepage built with Vite, Tailwind CSS, Lucide React, and reusable shadcn/ui-style components.

## Run locally

```powershell
npm install
npm run dev
```

Create a production build with `npm run build`. Hero and gallery photography currently use Unsplash image URLs.

## Local authentication demo

The frontend currently has no authentication API, so demo accounts, role information, inventory changes, and inquiries are stored in this browser's local storage. Passwords are stored as salted PBKDF2 hashes.

The seeded administrator account is:

- Email: `admin@easyride.local`
- Password: `RideAdmin!2026`

Register a separate account through the Login modal to try the customer profile and inquiry history. The local role checks are for frontend demonstration only; use a backend identity service and server-side authorization before deploying real customer or admin data.
