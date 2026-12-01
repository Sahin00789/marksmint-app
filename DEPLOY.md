# Deploy the client to Vercel

The client is a static Vite build. Vercel builds it from GitHub on every push — no CLI, no `wrangler`, no manual upload.

## One-time setup

1. Go to <https://vercel.com/new> and import the `Sahin00789/marksmint-app` repository.
2. Keep the defaults; `vercel.json` already sets:
   - Framework: Vite
   - Build command: `npm run build`
   - Output directory: `dist`
3. Add environment variables under **Project → Settings → Environment Variables** for **Production**, **Preview**, and **Development**:

| Variable | Value |
| --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | Google Web client ID (same as the server's `GOOGLE_CLIENT_ID`) |
| `VITE_API_BASE_URL` | `https://api.yourdomain.com/api/v1` |

4. Click **Deploy**.

The production build refuses API calls when `VITE_API_BASE_URL` is missing or not an absolute `http(s)` URL, so a misconfiguration produces a clear message instead of a `nonce` TypeError. Requests to `/api/*` on the Vercel host return `404` rather than the single-page-app fallback, which also prevents false-green health checks.

## Everyday deploys

```powershell
cd E:\webapps\MarksMint\client
git add .
git commit -m "your change"
git push origin main
```

- `main` → production deployment.
- Any other branch → preview deployment.
- Pull requests get their own preview URL.

Check progress under **Deployments**.

## Why `VITE_*` variables need a redeploy

Vite replaces `import.meta.env.VITE_*` at build time. Changing a variable in Vercel does **not** change an existing deployment — trigger a new deployment after editing variables.

`vercel.json` also gives hashed files in `assets/` long-lived caching while keeping `sw.js` revalidated, so a new deploy is picked up.

## Server hosting

**Client-only on Vercel.** The Fastify server stays on a separate Node host such as Railway, Render, Fly.io, or a VPS. It expects a long-running process for WebSockets and PostgreSQL pooling. (Vercel Functions can serve WebSockets, but connections are capped by function duration, so a dedicated host is simpler and cheaper for this server.)

Two settings matter after the client moves:

1. Set the server's `APP_ORIGIN` to the Vercel production URL (or your custom domain).
2. Prefer domains under the same registrable domain, e.g. `app.example.com` (Vercel) and `api.example.com` (server). The server's auth cookies default to `SameSite=Strict`. If the client and API are on unrelated sites, set the server's `COOKIE_SAME_SITE=none`; browsers require HTTPS for that mode.

Also add the Vercel domain to the Google OAuth client's **Authorized JavaScript origins**.

## Local development

```powershell
cd E:\webapps\MarksMint\server
npm run dev

cd E:\webapps\MarksMint\client
npm run dev
```

Leave `VITE_API_BASE_URL` empty locally; Vite proxies `/api` to `http://localhost:5000`.
