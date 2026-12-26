# AeroFarm Simulator

AeroFarm models indoor aeroponic crop growth and profitability. The React app runs on Cloudflare Pages. Its Node API runs on Render and stores accounts, simulations, and farm tasks in PostgreSQL. Use an empty database for a fresh installation.

## Local development

Install Node.js 24 and run `npm ci --legacy-peer-deps`. Create a git-ignored `.env.local` with the API settings below, using `PUBLIC_ORIGIN=http://localhost:7905`. Start the API with `npm run start:api` and then run `npm run dev` in a second terminal. The Vite server proxies `/api` to port 3001.

## Deploy

1. Create an empty Neon database. Keep its TLS connection URL in the Render environment as `DATABASE_URL`.
2. Create a Cloudflare Pages project for this repository. Build with `npm run build`, publish `dist`, and keep the repository root as the root directory so Pages picks up `functions/api/[[path]].js`. Set the build environment variable `NPM_CONFIG_LEGACY_PEER_DEPS=true`.
3. Create the Render service from `render.yaml`. Set `PUBLIC_ORIGIN` to the Cloudflare Pages production origin. Use a new random secret for `API_PROXY_SECRET` and set the same value in the Pages production runtime. Set `RENDER_API_ORIGIN` in Pages to the HTTPS Render service origin, then deploy Pages with those settings.
4. Configure at least one sign-in method in Render. Verify a new account can sign in, run a simulation, save it, and open it from Reports before changing the portfolio link.

| Render setting | Purpose |
| --- | --- |
| `DATABASE_URL` | Dedicated PostgreSQL connection with permission to create the app schema. |
| `PUBLIC_ORIGIN` | Exact browser origin. Use the Cloudflare Pages production hostname or final custom domain. |
| `BETTER_AUTH_SECRET` | Random secret for authentication. Render generates it from the blueprint. |
| `API_PROXY_SECRET` | Shared secret, at least 32 characters, set in Render and Pages runtime. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Enables Google sign-in. Set the OAuth redirect to `<PUBLIC_ORIGIN>/api/auth/callback/google`. |
| `RESEND_API_KEY`, `AUTH_EMAIL_FROM` | Enables email/password sign-up, email verification and password reset. Use a verified sender. |
| `GEMINI_API_KEY` | Enables the crop advisor, plant scanner and AI farm task generation. |
| `GEMINI_MODEL` | Optional model override. Defaults to `gemini-flash-latest`. |

Only the server receives provider secrets. The browser calls the same-origin Pages API, and the Render API scopes records to the authenticated account. The old Supabase files are retained for reference. Their migrations are unnecessary for this installation.

Run `npm run build`, `npm test` and `npx tsc --noEmit -p tsconfig.app.json` to verify changes.
