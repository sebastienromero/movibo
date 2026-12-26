# Movibo cycling reviews

The homepage links to /bici. The original /pistes map is independent.
Vite serves the frontend and proxies /api/bici/ to local Pages on port 8794.
For a complete local preview, run from the Movibo root with Node 24+ and the
existing sibling checkout. The development database has already been initialized
on this Mac. Keep the state directory outside dist and public.

```sh
D1="$HOME/Documents/Code/others/forum-bici-bogota/d1"
node --test server/bici/api.test.mjs
npm run build
"$D1/node_modules/.bin/wrangler" pages dev dist --ip 127.0.0.1 --port 8794 --compatibility-date 2026-01-01 --d1 DB=00000000-0000-0000-0000-000000000000 --persist-to "$D1/private/movibo"
```

Open http://127.0.0.1:8794/bici. Stop with Ctrl+C. For live editing start
npm run dev separately while Pages is running.

For an empty local database, apply schema.sql once with the sibling Wrangler
local config using the same persistence directory and placeholder database ID.
Only import verified current avis records. Historical ratings stay archived.
The valid IDs in ids.json correspond to public/data/bici-segments.js. Update
both together when changing segment data and verify IDs before any migration.

No production database is configured. Before a future release, provision a
separate D1 binding named DB for Pages, apply the schema to an empty database,
reconcile current submissions and verify moderation, backups and free limits.
Review the movibo Pages deployment configuration for functions support.
Never place exports, credentials or private state in static assets.
New reviews default to pending. Review them privately in D1 before setting
approved to 1 by ID. Summary and comment responses may be cached for 60 seconds.
