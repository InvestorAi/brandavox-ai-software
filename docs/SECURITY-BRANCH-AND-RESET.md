# Branch, production deployment and forced password reset

Date: 2026-12-29. No secret values in this file. The owner approved
pushing this code to `main` on 2026-12-29, which deploys the old app
at brandavox-ai-software.vercel.app; it does not touch Zreela at
zreela.brandavox.com (story-studio). The production-branch change
below and any account flagging have NOT been applied; both still
need the owner's separate decisions.

## The situation in plain words

One repository (`InvestorAi/brandavox-ai-software`) carries two
different products on two branches:

- `story-studio` is Zreela, served at zreela.brandavox.com. Its
  sign-in is real and fails closed. It is clean.
- `main` is the older Brandavox AI agency app. It is the Vercel
  production branch, so it is publicly served at
  brandavox-ai-software.vercel.app. Its mock sign-in was removed and
  passwords are now hashed (commits 2454e1c, c429950, 2e6c5fb), but
  it is still a second public product nobody is selling, and a push
  to `main` is what Vercel calls production.

The risk is structural, not a code bug: production means `main`,
while the product customers use lives on `story-studio`. One wrong
domain or branch setting can put the old app where Zreela should be.

## Recommendation (owner decision)

Make `story-studio` the production branch and retire the public
`main` deployment. Keep the `main` branch in git for history; delete
nothing.

Exact steps, in order, when the owner says go:

1. In Vercel, open the `brandavox-ai-software` project, then
   Settings, then Git. Change the Production Branch from `main` to
   `story-studio`. Do not change any domain yet.
2. Trigger one production deployment from `story-studio` and confirm
   it is Ready. Confirm zreela.brandavox.com still shows Zreela and
   sign-in still works with a real account.
3. In Settings, then Domains, confirm zreela.brandavox.com points at
   this project. The generated brandavox-ai-software.vercel.app
   address will then serve Zreela, not the old app. If even that is
   unwanted, turn on Deployment Protection for the project instead
   of deleting anything.
4. After one clean week, rename the old branch in git to
   `archive/brandavox-ai-app` if desired. Renaming is optional and
   needs its own approval; it is not required for safety.
5. Rollback at any point: set the Production Branch back to `main`
   and redeploy the last known-good main deployment. No data moves
   in either direction, because the two branches use separate
   account backends.

Until step 1 is approved, do not push to `main` for routine work:
every main push is a public production deploy of the old app.

## Forced password reset for mock-era accounts

Accounts created through the retired mock sign-in flow may hold a
password the owner never chose. Those accounts must set a new
password before signing in again. The mechanism is implemented:

- Supabase accounts: `app_metadata.password_reset_required = true`
  (service role only; the owner cannot edit it). Sign-in verifies
  the password first, then refuses with neutral guidance, signs the
  session out, and points to "Forgot password?". The proxy enforces
  the same flag on existing and OAuth sessions, so no session route
  bypasses it. The flag clears only in the same server operation
  that sets the new password supplied through the reset page; it
  cannot be cleared on its own.
- MySQL accounts: `users.password_reset_required` column, added
  idempotently by `initMysqlTables`. Same neutral guidance after
  password verification. A legacy rehash does not clear the flag.
  Warning: MySQL accounts have no self-service reset route yet (the
  forgot-password route is Supabase-only), so do not flag MySQL
  accounts until a reset route for them is built and verified; the
  operator script refuses `--mysql --apply` without
  `--reset-route-verified`.
- Forgot-password route and pages (`/forgot-password`,
  `/reset-password`) answer identically whether or not an account
  exists. The login page previously linked to a dead `/login/reset`
  address; it now links to the real page.

Owner runbook, after this code is live and the reset email route is
verified with one real account:

1. List the mock-era account emails in a local file, one per line.
   If mock accounts cannot be told apart from real ones, the safe
   choice is to flag every pre-fix account; owners simply set a new
   password once.
2. Dry run first (changes nothing):
   `node scripts/force-password-reset.mjs --emails-file accounts.txt`
   For MySQL accounts add `--mysql`, or `--mysql-legacy` to flag
   every pre-fix plaintext row.
3. Apply with `--apply`, with the service key supplied through the
   environment only, never in chat or in the file. Before flagging
   anyone, confirm the production deployment actually has the
   account backend configured (service key present server-side and
   reset email arriving for one real account); without that, reset
   routes answer unavailable and flagged owners would be locked out.
4. Watch one flagged owner complete the reset and sign in before
   announcing anything.

Decisions still owed by the owner: production branch change above,
which accounts get flagged, and whether the old app stays reachable
at all after the branch change.
