# ZEVRN — Streetwear Store

Premium streetwear storefront built with React, TypeScript, Vite and an Express API.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Open the local URL printed by the server (default: `http://localhost:3000`).

## Deploy

This repository is configured for a split deployment:

- **Render:** deploy the API using the included `render.yaml` Blueprint.
- **Vercel:** import this same repository, select **Vite**, set build command to `npm run build`, and output directory to `dist`.

### Render environment variables

Set these in the Render service:

- `APP_URL` — Render API URL
- `FRONTEND_URL` — Vercel site URL
- `ADMIN_EMAIL` — admin login email
- `ADMIN_PASSCODE` — strong admin passcode
- `GEMINI_API_KEY` — optional; required for AI assistant features

Keep the Render persistent disk enabled. The app stores its JSON data and uploads on that disk.

### Vercel environment variable

Set:

- `VITE_API_BASE_URL` — the Render API URL, without a trailing slash

Redeploy after changing environment variables. Set the exact Vercel origin in Render's `FRONTEND_URL`.

## Important

- Do not upload `.env` or secrets to GitHub.
- `VITE_*` variables are public in the browser; never put server secrets in them.
- Configure persistent storage and backups before accepting real orders.
- Test `/api/health` on the Render URL after deployment.
