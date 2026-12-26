# Movibo moderation

Separate Worker and Vite build. The public Movibo Pages project has no moderation routes.
Install the parent project dependencies first, then run these commands from moderation
with Node 24 or later.

    npm ci
    node --test moderation.test.mjs
    npm run build
    npm run preview

Open http://127.0.0.1:8796/ on this Mac. The local simulator has a separate copy of the
database. No email login is used locally. Keep local.json and local.mjs local only.
On a fresh machine, before preview, initialize the empty simulator once with

    npx wrangler d1 execute DB --local --config local.json --file ../server/bici/schema.sql
    npx wrangler d1 execute DB --local --config local.json --file migration.sql

Optional sample data must be kept private. Do not copy .wrangler into a website build.
The simulator does not sync. Undo reverts the latest decision in this tab, and checks
the revision so a later decision cannot be overwritten. Older decisions can be
changed using the approved and rejected lists. Times are shown in Bogotá time.
The comparison includes each overlapping approved review once. Per-segment averages
on the public map can differ and may take a minute to refresh.

## Future release checklist

- Verify the D1 binding in wrangler.json. Back up D1 and apply migration.sql once to
  the existing database after approval. Keep the existing approved field for Pages.
- Only deploy worker.mjs with wrangler.json, never local.json. Without Access variables
  the production Worker returns 403. All assets must run through the Worker first.
- Enable Cloudflare Access for the entire workers.dev hostname. Replace any broad
  default policy with a single allowed administrator email and one-time PIN login.
  Use a 24-hour session. Keep preview URLs disabled.
- Set ADMIN_EMAIL privately on the Worker to the same exact email. Set ACCESS_ISSUER
  to the HTTPS team origin without trailing slash and ACCESS_AUD to this application's
  audience tag. Never put these in Vite variables. Redeploy with the same settings.
- Verify login, sign-out, anonymous denial on assets and API, and access from the
  authorized account before relying on it. Check Workers Free and Access Free quotas.
