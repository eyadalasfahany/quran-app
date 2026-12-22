# ADR 0138: The website moves from Vercel to Cloudflare

Date: 22 Dec 2026 · Status: accepted (developer)

## Context

taybah-app.com is static HTML that was hosted on Vercel. The account reached its plan limit, and Vercel answered every
visit with `402 DEPLOYMENT_DISABLED`. The domain's DNS is already on Cloudflare.

## Decision

1. **Cloudflare Workers static assets**, with no Worker script. Requests for static files are free and have no daily
   limit, so traffic can't switch the site off again. A script would count every page view against the free plan's
   100,000 requests a day.
2. **Same URLs.** `drop-trailing-slash` serves `/support` and `/en`, and redirects `/support.html` and `/en/`. The
   404 page and the headers are the same as before.
3. **Redirects that need the host or the query** (`www`, and old `?lang=en` links, ADR 0063) are Cloudflare Redirect
   Rules on the zone, because static assets can't match them without a script.
4. `vercel.json` stays until the new site is live on the domain, then it is deleted.

## Consequences

- Deploying is `npx wrangler@4 deploy` in `website/`, from `main`. A push alone no longer publishes the site until the
  repository is connected in Cloudflare (Workers → taybah-website → Settings → Builds).
- The API on Railway, the audio on R2 and the suggestions form are not affected.
