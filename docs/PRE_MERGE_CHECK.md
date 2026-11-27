# Pre-merge check: staging to main

**Merged to main and live on medigify.com on 2026-11-27** (`553af0b`). Production database upgraded with `docs/production_migrations.sql` (002 to 006), local backup in `backups/prod-20261127-2306/` (not in git). Kept the existing database: all 40 users and their paid modules stay.

Last updated 2026-11-27. Staging is ahead of main and main has nothing staging lacks, so the git merge itself is a clean fast-forward. The risk is everything around it.

Legend: `[x]` done and verified, `[ ]` to do, `BLOCKER` must be done before merging.

---

## 1. Merge blockers

- [x] **Google sign-in works on staging** (tested by the owner, 2026-11-27). Google Identity Services, then `supabase.auth.signInWithIdToken`. Client ID is built into `GoogleButton.tsx` (public value); `NEXT_PUBLIC_GOOGLE_CLIENT_ID` overrides it if set.
  - [x] Google Cloud: project, branding (name, support email, home/privacy/terms links, `medigify.com` authorised), audience External, published
  - [x] Web client with JavaScript origins: `http://localhost:3000`, the staging URL, `https://medigify.com`, `https://www.medigify.com`
  - [x] Staging Supabase: Authentication, Providers, Google on, Client ID + Secret pasted
  - [x] Client ID in `frontend/.env.local` and built into the code (Vercel variable optional)
  - [ ] Re-run `005_onboarding_details.sql` on staging (phone is optional now)
  - [x] Test on staging: Google login works
  - [ ] Existing user keeps their data, PWA on Android and iPhone
- [ ] **BLOCKER: Back up the production database** (Supabase, Database, Backups) before any migration.
- [ ] **BLOCKER: Production migrations**, in order, right before the deploy:
  1. `docs/migrations/002_lock_questions.sql`
  2. `docs/migrations/003_cards_and_tests.sql`
  3. `docs/migrations/004_notifications.sql`
  4. `docs/migrations/005_onboarding_details.sql`
- [ ] **Production Supabase Auth:** Google provider on (same Client ID + Secret), Site URL `https://medigify.com`.
- [ ] **Vercel production env:** production Supabase URL and keys (never staging `alkwdqwyggcfwbfixhcq`), plus the Google Client ID.
- [ ] **Privacy policy:** mention Google sign-in (name, email, profile picture). The welcome form no longer asks for a phone number. Google checks the policy link on the consent screen.
- [ ] **Payments:** not tested on staging. Run one sandbox payment end to end, or confirm the payment code matches main.

## 2. Code health

- [x] Production build passes (`next build`, all routes)
- [x] TypeScript passes
- [x] Lint: 0 errors (was 5), 1 warning. Generated `public/sw.js` is now excluded
- [x] Staging deploys succeed on Vercel
- [x] Guests are blocked from practice questions in the database
- [x] Demo login only works on preview deployments with the staging database

## 3. Manual test on staging (phone first, then desktop)

- [x] Landing: intro, hero, boards strip, How it works, closing button, footer
- [x] Login popup opens from every Start / Log in button, Esc and tap outside close it
- [x] Guest opening /practice or /test is sent to log in
- [x] New user goes to /welcome once (all optional, Continue or Skip for now), then where they were going
- [ ] Google sign-in (after the Client ID)
- [ ] Practice: flashcards and quiz, free user gets 5 MCQs per subject and the paywall
- [ ] Timed test: start, finish, result, history, retake
- [ ] Cards: saved wrong answers, flip, swipe, delete
- [ ] Profile: edit name and year, log out
- [ ] Notification bell
- [ ] Light and dark mode on every screen
- [ ] Installed PWA on Android and iPhone

## 4. Unslop pass

The saved prompt is generic, so only what fits Medigify was applied. Kept on purpose: the Title Case hero headline and the 01 / 02 / 03 step numbers.

| Item | Done |
|---|---|
| All caps subtitles | [x] `.label-mono` and 9 other labels are now sentence case with normal spacing (tab bar, cards, Home, setup) |
| Eyebrows | [x] Removed above the hero, How it works, FAQ and welcome headings |
| Em dashes | [x] None left in visible text |
| Periods in titles | [x] Removed ("Questions, answered", closing CTA) |
| Gradient backgrounds | [x] Paywall banner and install guide are solid now. "gradient-accent" buttons were already solid |
| Negative letter spacing | [x] Headlines -0.01em (was -0.035em), wordmark -0.02em (was -0.04em) |
| One big shadow | [x] Login card uses three small layered shadows |
| "Submit" button | [x] Timed test says "Finish test" |
| Landing CTA bigger | [x] 60px tall, 17px text |
| Italics, Instrument Serif, ASCII, dithering, squiggles, breadcrumbs | [x] None found |
| Borders, dividers, opacity shades | Kept: the outlined cards are part of the design system. Revisit screen by screen if something feels busy |
| Pills | Kept where they are real controls (chips, icon buttons, badges) |

## 5. SEO pass

| Item | Status |
|---|---|
| sitemap.xml | [x] Home, pricing, install guide, FAQ, policies. `/practice` removed (login only) |
| robots.txt | [x] Private pages disallowed (dashboard, practice, test, flashcards, profile, welcome, payment, api) |
| noindex | [x] None on production. Vercel previews are noindex automatically |
| Canonical tags | [x] Home, FAQ, pricing, install guide, login, all policies |
| Meta titles | [x] Every public page (pricing and install guide added) |
| Meta descriptions | [x] Every public page (policies added) |
| One H1 per page | [x] Checked: home, FAQ, pricing, install guide, privacy, login |
| Alt text | [x] Every image has alt |
| Schema markup | [x] WebApplication, EducationalOrganization, FAQPage on /faq |
| Internal links | [x] Header and footer |
| Broken links | [x] Crawled public pages, all 200 |
| Images | [x] Deleted unused files (136 KB `logo.svg` and starter SVGs) |
| Mobile | [x] 375px, no sideways scroll |
| HTTPS | [x] Vercel |
| Clean URLs | [x] |
| llms.txt | [x] `public/llms.txt` |
| Core Web Vitals | [ ] Measure with PageSpeed Insights after the production deploy. The intro covers the hero for about 2.6 s on a first visit |
| Backlinks | Not code: college societies, MBBS Facebook groups, student ambassadors, YouTube explainers, Pakistani med blogs |

## 6. Merge day order

1. Google sign-in working on staging and tested on real phones
2. Back up the production database
3. Run migrations 002 to 005 on production
4. Production Supabase: Google provider on. Vercel production env checked
5. Merge `staging` into `main`, Vercel deploys production
6. Smoke test medigify.com: landing, Google login, welcome, practice, test, Cards, pricing
7. Send a bell notification about what's new (`scripts/notify.mjs` with the production env file)
