# AeroFarm Simulator

AeroFarm models indoor aeroponic crop growth and profitability. Cloudflare Pages serves the React frontend, Render runs the Go API, and Cloudflare D1 stores accounts, sessions, saved simulations and crop tasks. Workers AI handles crop advice, farm schedules and plant photos.

## Local development

Use Go 1.26 and Node.js 24. Run `npm ci`. Set the API environment variables below in your shell with `PUBLIC_ORIGIN=http://localhost:7905`, then run `npm run start:api` and `npm run dev` in separate terminals. Use a separate D1 database if you want local work isolated from the hosted demo. Vite proxies `/api` to port 3001.

Run `go test ./...` to exercise the HTTP endpoints against a SQLite fixture with mocked Cloudflare AI and Resend. Run `npm test`, `npm run build` and `npx tsc --noEmit -p tsconfig.app.json` for the frontend.

## Deploy

1. Apply the migrations with `npx wrangler d1 migrations apply aerofarm-db --remote --config cloudflare/wrangler.toml`. The configuration points to the dedicated AeroFarm database.
2. Connect this repository to Render and deploy `render.yaml` from the `aerofarm-go-cloudflare` branch. Set `PUBLIC_ORIGIN=https://aerofarm-simulator.pages.dev` and configure the Render values below.
3. On the `aerofarm-simulator` Pages project, set `RENDER_API_ORIGIN` to the HTTPS Render origin and add the same `API_PROXY_SECRET` as an encrypted production variable. Run `npm run build`, then from the repository root run `npx wrangler pages deploy dist --project-name aerofarm-simulator --branch aerofarm-go-cloudflare`. Running the command here includes the same-origin API proxy under `functions/api/`.
4. Enable at least one sign-in method. Verify sign-in, saving and reopening a simulation, the AI advisor, the crop calendar and the plant scanner before switching the portfolio link.

| Render variable | Value |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | The Cloudflare account that owns AeroFarm’s database. |
| `CLOUDFLARE_D1_ID` | `d5389c4f-b9ca-4de8-abd9-962c37082cc9`. |
| `CLOUDFLARE_API_TOKEN` | An API token scoped to that account with D1 Edit and Workers AI access. Store it in Render. |
| `API_PROXY_SECRET` | A matching randomly generated secret of at least 32 characters in Render and Cloudflare Pages. |
| `PUBLIC_ORIGIN` | The exact Pages production origin, without a trailing slash. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google sign-in credentials. Set the redirect URI to `https://aerofarm-simulator.pages.dev/api/auth/callback/google`. |
| `RESEND_API_KEY`, `AUTH_EMAIL_FROM` | Optional email/password registration and recovery. Use a verified Resend sender. |

The backend enforces per-account and daily quotas for Workers AI. Text generation uses Llama 3.3 70B. Plant scanning uses Llama 3.2 11B Vision and supports JPEG, PNG and WebP. The Cloudflare account owner needs to [review and accept Meta’s model terms](https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/) before enabling production plant scanning.

This is a fresh database. The previous Supabase migrations are kept for reference.
