# Cloudflare deployment guide (MarksMint client)

## What was broken

Both local repositories were **ahead of their GitHub remotes**:

- `client`: `46250a4 feat: use live icon-and-text MarksMint branding` was not pushed.
- `server`: `17780fc feat: add school branch labels and branded result PDFs` was not pushed.

Cloudflare Pages Git integration builds **the commit on GitHub**, not the files on this PC, so the site kept showing the old version. Both commits have now been pushed and both branches are in sync.

`cloudflared` is installed on this machine, but it is a **tunnel** client. It does not deploy Pages projects and it cannot set Pages environment variables. Use `wrangler` (installed here as a dev dependency) for CLI deploys.

## Two ways to publish the client

### 1. Git integration (already configured)

```powershell
cd E:\webapps\MarksMint\client
git add .
git commit -m "your change"
git push origin main
```

Cloudflare automatically builds `main`. In the Pages dashboard, check **Deployments** to see the build status. Nothing else is needed.

### 2. Direct CLI deploy (fallback / no Git)

First authenticate once:

```powershell
cd E:\webapps\MarksMint\client
npx wrangler login
```

Find the exact Pages project name (do not guess — a wrong name creates a new project):

```powershell
npx wrangler pages project list
```

Deploy:

```powershell
$env:CLOUDFLARE_PAGES_PROJECT = "your-existing-pages-project"
npm run deploy:pages
```

`npm run deploy:pages` runs `npm run build`, then uploads `dist` to that project on branch `main`.

Alternative for automation: set `CLOUDFLARE_API_TOKEN` instead of logging in.

## Environment variables

### In the Cloudflare dashboard (Git builds)

Pages → your project → **Settings → Environment variables**.

| Variable | Value | Notes |
| --- | --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | Web client ID from Google Cloud | Must match the server's `GOOGLE_CLIENT_ID`. Leave empty to use email-code login only. |
| `VITE_API_BASE_URL` | e.g. `https://api.yourdomain.com/api/v1` | Leave empty to use `/api/v1`. |

Important: `VITE_*` variables are **build-time** values baked into the JavaScript bundle. After adding or changing one, you must trigger a **new deployment** (push a commit or click *Retry deployment*). Old deployments do not change retroactively.

### For direct `wrangler` deploys

Wrangler builds locally, so dashboard build variables are not injected into that build. Put the same values in a local, gitignored `client/.env.production` before running `npm run deploy:pages`:

```dotenv
VITE_GOOGLE_CLIENT_ID=
VITE_API_BASE_URL=https://api.yourdomain.com/api/v1
```

`.env.production` is now ignored by Git. Never commit real credentials.

### Server variables are not Pages variables

`DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECRET`, `IP_HASH_PEPPER`, `SMTP_*`, `CLOUDINARY_*`, and `GOOGLE_CLIENT_ID` belong on the machine hosting the Fastify API (`server/.env`). Cloudflare Pages serves static assets (and Workers functions); it cannot run this Node/PostgreSQL server. Adding those values to Pages will not make the API work.

## Other notes

- `public/api/404.html` makes every unmatched `/api/*` request return a real 404, while Cloudflare Pages' built-in SPA fallback still serves `index.html` for client routes like `/school/results`. A catch-all `_redirects` rewrite would wrongly answer `/api/v1/health` with `index.html` 200 and make the status panel show false green "Server/Postgres" badges.
- Health checks, the status WebSocket, logout and token refresh all use `VITE_API_BASE_URL` via `src/config/api.ts`. If that variable is empty in a Pages build, the site has no backend at its own origin and those checks correctly show offline.
- Google sign-in is disabled until `VITE_GOOGLE_CLIENT_ID` is present **at build time** and the API can serve `/auth/google/nonce` to the browser. Add the variable in Pages, then redeploy; also ensure the server's `GOOGLE_CLIENT_ID` matches.
- The service worker caches the app shell. If a browser still shows an old build after a successful deployment, do a hard reload (Ctrl+Shift+R) or unregister the service worker once.
- `cloudflared tunnel --url http://localhost:5173` only creates a temporary public URL to your local dev server. It is not a deployment and does not replace either method above.
