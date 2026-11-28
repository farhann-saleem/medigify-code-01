# Medigify

MCQ question bank for Pakistani medical students: past paper MCQs with explanations, flashcards and timed tests. Web app plus installable PWA.

- Live: https://medigify.com (branch `main`)
- Staging: Vercel preview of branch `staging`, on its own Supabase project

## Stack

Next.js 16 (App Router, `proxy.ts` instead of middleware), React 19, Tailwind CSS v4, Supabase (Postgres, auth, row level security), Serwist (PWA), Vercel. Sign-in is Google only (Google Identity Services + `supabase.auth.signInWithIdToken`).

## Folders

```
frontend/                 the Next.js app
  app/
    (marketing)/          public pages: landing, FAQ, pricing, install guide, policies
    (app)/                logged-in app: Home, Practice, Test, Cards, Profile, payment
    (auth)/               /welcome (first-login details), /signup → /login
    login/                full-page login (same card as the popup)
    api/                  demo login (staging only), payments
  components/             UI by area: landing, auth, app, quiz, charts, layout, ui
  hooks/                  useUser, useTheme, useNotifications, ...
  lib/                    data access (questions, cards, tests, home), plans, pricing
  proxy.ts                login gate + first-login /welcome redirect
docs/
  database/schema.sql     base schema
  database/migrations/    numbered changes, run in order
  design/DIRECTION.md     design system rules
  adding-mcqs.md          MCQ structure, editor, bulk import
scripts/
  import_mcqs.py          parse the tagged .docx MCQs and upsert into Supabase
  notify.mjs              send a notification to the in-app bell
```

## Run locally

```bash
cd frontend
npm install
npm run dev
```

`frontend/.env.local` (not in git) needs:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

Use the **staging** Supabase keys locally. Production keys live only in Vercel (Production). On staging, the login popup also offers one-tap test accounts.

## Database

New Supabase project: run `docs/database/schema.sql`, then each file in `docs/database/migrations/` in number order, loading the MCQs with `python3 scripts/import_mcqs.py --env <env file>` between 007 and 008. Then turn on the Google provider (Authentication, Providers) with the Google client ID and secret.

Changes to an existing database go in a new numbered migration file. Run it on staging first, then production.

## Deploy

1. Work on `staging`, push, and check the staging preview.
2. When it's approved, fast-forward `main` to `staging`. Vercel deploys production.
3. If the change has a migration, run it on the production database first.

## Notifications

```bash
node scripts/notify.mjs "Title" "Message" /practice --kind content
```

Uses `frontend/.env.local` (staging) unless `--env <file>` is given, and asks before sending.
