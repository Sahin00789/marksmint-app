# Cloudflare deployment guide (MarksMint client)

## Current setup

The dashboard shows `marksmint-app` as a **Worker with static assets**, not a classic Pages project:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Root directory: `/`

`wrangler.jsonc` in this folder now matches that setup:

```jsonc
{
  "name": "marksmint-app",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
```

Without this file, `npx wrangler deploy` has no asset directory or Worker name and the build cannot publish anything.

## Publishing

### Git builds (usual path)

```powershell
cd E:\webapps\MarksMint\client
git add .
git commit -m "your change"
git push origin main
```

Cloudflare builds `main` automatically. Check **Builds → Deployments** for status.

### Direct CLI deploy (fallback)

```powershell
cd E:\webapps\MarksMint\client
npx wrangler login        # once, or set CLOUDFLARE_API_TOKEN
npm run deploy:worker     # build + wrangler deploy
```

The project name comes from `wrangler.jsonc`, so there is nothing else to configure.

## Variables and secrets

### Why "Runtime variables and secrets" is unavailable

A Worker that only serves static assets has no Worker code to receive bindings, so Cloudflare correctly disables **Runtime variables**, **Bindings**, **Logpush** and **Triggers**. That is expected and not a problem for this app.

### Where to put the `VITE_*` values

Use **Builds → Variables and secrets** (the section currently showing *"No build variables or secrets configured"*). These are injected into `npm run build` and baked into the JavaScript bundle:

| Variable | Example | Notes |
| --- | --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | `734787...apps.googleusercontent.com` | Required to enable the Google button. Must match the server's `GOOGLE_CLIENT_ID` and allow the Worker domain as an authorized JavaScript origin. |
| `VITE_API_BASE_URL` | `https://api.yourdomain.com/api/v1` | Required when the API is not hosted at this Worker's own origin. Empty = `/api/v1` relative. |

These are **build-time** values. Adding/changing them does not alter existing deployments — trigger a new deployment (push a commit or retry the build).

For a direct `wrangler` run the build is local, so put the same values in a gitignored `client/.env.production` instead.

### Server secrets

`DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECRET`, `IP_HASH_PEPPER`, `SMTP_*`, `CLOUDINARY_*` and the server-side `GOOGLE_CLIENT_ID` belong in `server/.env` on the machine hosting the Fastify API. A static-assets Worker cannot run that Node/PostgreSQL server.

## Behaviour notes

- Health checks, the status WebSocket, logout and token refresh all use `VITE_API_BASE_URL` via `src/config/api.ts`. Responses must be JSON, so an `index.html` fallback can no longer produce false green badges.
- Google sign-in stays disabled until the client ID exists at build time **and** the API can serve `/auth/google/nonce` from the browser.
- `public/api/404.html` is kept as an extra guard against API paths being served HTML.
- The service worker caches the app shell. After a successful deploy, use Ctrl+Shift+R if a browser shows an old build.
- `cloudflared tunnel --url http://localhost:5000` can temporarily expose your local API over HTTPS for testing. It is a tunnel, not a deployment method.

## Security

If you pasted the Cloudflare **API token** from the Builds panel into chat or any document, revoke it now at **Cloudflare dashboard → My Profile → API Tokens**, then create a new one. A token shown in a screenshot or message must be treated as compromised.
