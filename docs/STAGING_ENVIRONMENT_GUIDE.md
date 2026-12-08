# SMARAN — Isolated Staging Environment & Protection Guide

**Mode:** Infrastructure Preparation (Read-only audit; `.env.local` and production untouched)

---

## 1. Current Production Configuration Audit
- **`.env.local`:** Points to `https://xlkekdkuteqqlpzalkou.supabase.co` with keys `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, and `DATABASE_URL`.
- **Supabase Client / Server / Proxy:** `src/lib/env.ts` reads those 4 env vars; `src/app/auth/actions.ts` uses `NEXT_PUBLIC_SITE_URL` / `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` / request host for `/auth/callback`.
- **Next.js Config (`next.config.ts`):** Security headers only (`X-Frame-Options`, `CSP`, etc.); zero hardcoded project URLs.
- **Storage Buckets:** No Supabase Storage buckets are currently referenced in `src/` or `supabase/migrations/`.
- **Migrations (`supabase/migrations/`):** 23 SQL files (`0001`–`0023`), executed via `scripts/db-migrate.mjs` (`node --env-file=.env.local scripts/db-migrate.mjs`), which tracks applied checksums in `private.schema_migrations`.

---

## 2. Production Protection Guarantees
1. **`.env.local` Remains Production-Only:** Never overwrite `.env.local` with staging credentials, and never copy `xlkekdkuteqqlpzalkou` keys into `.env.staging`.
2. **Explicit Staging Targeting:** Never run `npm run db:push` (which hardcodes `--env-file=.env.local`) for staging. Staging commands must explicitly pass `--env-file=.env.staging` and assert `NEXT_PUBLIC_SUPABASE_URL` does **not** contain `xlkekdkuteqqlpzalkou`.
3. **Independent Migration Histories:** The dedicated staging Supabase database maintains its own `private.schema_migrations` table, completely isolated from production.
4. **Separate OAuth & Redirect Boundaries:** Staging uses its own Supabase callback (`https://<STAGING_REF>.supabase.co/auth/v1/callback`) and Vercel staging URL, preventing staging auth flows from landing on production.

---

## 3. Manual Setup Steps (Staging)

### A. Dedicated Supabase Staging Project
1. Create a new Supabase project (`smaran-staging`) in the Supabase Dashboard.
2. Enable **Point-in-Time Recovery / Daily Backups** on the staging project.
3. Under **Authentication → URL Configuration**:
   - **Site URL:** `https://<STAGING_DOMAIN>.vercel.app`
   - **Redirect URLs:** `https://<STAGING_DOMAIN>.vercel.app/auth/callback`, `http://localhost:3000/auth/callback`
4. Under **Authentication → Providers → Google**: create/reuse a Google OAuth client with Authorized Redirect URI `https://<STAGING_REF>.supabase.co/auth/v1/callback`.
5. *(Future-ready)* If storage is introduced later, create staging-only buckets (e.g., `smaran-staging-media`) with separate RLS policies.

### B. Local Staging Configuration
1. Copy `.env.staging.example` to `.env.staging` (ensure `.env*` gitignore covers `.env.staging`).
2. Populate `.env.staging` with the `smaran-staging` URL, publishable key, secret key, and staging pooler `DATABASE_URL`.
3. Run local staging checks with `node --env-file=.env.staging ...` (never `npm run db:push`).

### C. Separate Vercel Staging Deployment
1. Create a dedicated Vercel project (e.g., `smaran-staging`) linked to a `staging` Git branch—or scope Vercel **Preview** env vars strictly to `staging` (never sharing **Production** environment variables).
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `SUPABASE_SECRET_KEY`, and `DATABASE_URL` using **staging-only** values.

---

## 4. Migration Deployment Checklist (Fresh Staging Database)
Apply migrations in strict numeric order (`0001` → `0023`) against the verified staging `DATABASE_URL`:
1. Confirm `NEXT_PUBLIC_SUPABASE_URL` / `DATABASE_URL` project ref ≠ `xlkekdkuteqqlpzalkou`.
2. Apply base migrations `0001`–`0020` cleanly in sequence.
3. Verify and apply Satsang 2.0 migrations in order:
   - `0021_satsang_community_platform.sql` (`SHA256`: `CE2E307C4E3BEE64DD2C31C2BB13F8194BE22BF37A4531513022B3CE3A7C63B4`)
   - `0022_satsang_security_hardening.sql` (`SHA256`: `64673DA21D46120F76D3E02FAE468B0AD883813650BC7392912DD7D69387EA4D`)
   - `0023_satsang_privilege_hardening.sql` (`SHA256`: `23C5C803A2C023CF5BEE0B8E1BEE3DE3EAC8CE2798D0D5743905138FE5C22919`)
4. Execute `NOTIFY pgrst, 'reload schema';` and verify `private.schema_migrations` contains all 23 rows.
