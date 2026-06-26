# OC-Leads Dashboard

Static app + Supabase backend for mid-term-stay lead capture (South OC) and a
PIN-gated networking tracker.

## One-time Supabase setup (~3 min)

1. Go to https://supabase.com → sign in → **New project**. Pick a name
   (e.g. `oc-leads`), a strong DB password, a nearby region. Wait for it to
   provision.
2. Left sidebar → **SQL Editor** → **New query**. Paste the contents of
   `sql/schema.sql`, click **Run**. You should see "Success".
3. Left sidebar → **Project Settings** → **API**. Copy:
   - **Project URL** → paste into `js/config.js` as `SUPABASE_URL`
   - **anon public** key → paste into `js/config.js` as `SUPABASE_ANON_KEY`
4. Done. The anon key is meant to be public; access is controlled by the RLS
   policies in `schema.sql`.

## Run locally

Serve the `app/` folder with any static server, e.g.:
`python3 -m http.server 8000` then open http://localhost:8000

(ES modules require http://, not file://.)

## Deploy

Upload the `app/` folder to GitHub Pages or SiteGround. It's just static files.

## Access

- **Lead board:** anyone with the link.
- **People page:** PIN-gated (PIN is `MTR`, set in `js/config.js`).
