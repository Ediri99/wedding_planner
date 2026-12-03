# Deploying Maison de Vows

This covers the **staging** site: a private, hosted copy for testing on real phones,
with PayHere in sandbox mode and placeholder prices. Production is the same steps
again with live keys and the real domain, once the owner decisions in the launch
checklist are made.

Staging is kept out of search engines automatically (`robots.txt` disallows all and
every page sends `noindex`) unless `NEXT_PUBLIC_ALLOW_INDEXING=true`.

## What you need

| Account | Who creates it | Cost for staging |
| --- | --- | --- |
| GitHub (repo `Ediri99/wedding_planner`) | exists | free |
| Supabase | owner | Free plan is fine for staging; Pro (USD 25/month) for production backups |
| Vercel, signed in with GitHub | owner | Hobby is fine for staging; Pro (USD 20/month) for a commercial site |
| Resend | owner | free tier; optional for staging |
| PayHere sandbox | owner | free; optional for staging |

Without a Resend key, staging still works: emails are not sent, and staff can copy
the order link from the admin. Without PayHere sandbox keys, the card option shows
as unavailable on staging and bank transfer still works.

## 1. Supabase project

1. At supabase.com, create a project named `maison-de-vows-staging`, region
   **Southeast Asia (Singapore)**. Save the database password in a password manager.
2. On this computer, sign in and link the folder (opens a browser to sign in):

   ```powershell
   npx supabase login
   ```

   ```powershell
   npx supabase link --project-ref <project-ref>
   ```

   The project ref is the part of the project URL after `/project/`.
3. Create the tables, functions, storage buckets and seed data:

   ```powershell
   npx supabase db push
   ```

4. Apply the auth settings from `supabase/config.jsonc` (public sign-up off, TOTP MFA on):

   ```powershell
   npx supabase config push
   ```

   Then in the dashboard under Authentication > URL Configuration, set the Site URL
   to the staging address from step 2 below.

5. Copy from Project Settings > API: the project URL, the `anon` key and the
   `service_role` key. The service role key is a secret: it goes only into Vercel's
   environment variables and your local `.env.staging`, never into code or chat.

## 2. Vercel project

1. At vercel.com, Add New > Project > import `Ediri99/wedding_planner`.
   The branch must be on GitHub first.
2. Framework preset: Next.js (detected). Leave build settings at their defaults.
   `vercel.json` pins functions to Singapore (`sin1`), next to the database.
3. Environment variables (Settings > Environment Variables), for **Preview** and
   **Production** environments of this project:

   | Name | Staging value |
   | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | the Vercel address, e.g. `https://maison-de-vows-staging.vercel.app` |
   | `NEXT_PUBLIC_SUPABASE_URL` | from Supabase step 5 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from Supabase step 5 |
   | `SUPABASE_SERVICE_ROLE_KEY` | from Supabase step 5 (mark Sensitive) |
   | `RESEND_API_KEY` | optional |
   | `EMAIL_FROM` | optional, e.g. `Maison de Vows <orders@your-domain>` |
   | `PAYHERE_MERCHANT_ID` | optional, sandbox merchant ID |
   | `PAYHERE_MERCHANT_SECRET` | optional, sandbox secret (mark Sensitive) |
   | `PAYHERE_MODE` | `sandbox` |

   Leave `NEXT_PUBLIC_ALLOW_INDEXING` unset on staging.
4. Deploy. The build reads the catalogue from Supabase, so the migrations in step 1
   must be pushed first.

## 3. First owner login

Create a local `.env.staging` (git ignores it) with the three Supabase values, then:

```powershell
node --env-file=.env.staging scripts/add-staff.mjs you@example.com "a-strong-password" owner "Your name"
```

Sign in at `<staging address>/admin`, set up the authenticator app, then add other
staff from Admin > Staff & roles.

## 4. Optional: PayHere sandbox

In the PayHere sandbox merchant portal, add the staging domain under
Integrations > Domains & Credentials. The app sends PayHere its notify URL
(`<site>/api/v1/webhooks/payhere`) with every checkout, so nothing else is needed.

## 5. Smoke test

- The home page, shop and a product page load on a phone.
- `<site>/robots.txt` shows `Disallow: /`.
- Place a pre-order with bank transfer, open the order link, upload a receipt.
- Sign in to `/admin` with the owner login and see the order.

## Production later

Repeat with a separate Supabase project on Pro (daily backups), the real domain in
Vercel, live PayHere keys with `PAYHERE_MODE=live`, a verified Resend domain, and
`NEXT_PUBLIC_ALLOW_INDEXING=true` on the production environment only.
