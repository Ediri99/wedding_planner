# Maison de Vows

Online store for personalised wedding ring plates: storefront, customization studio,
pre-orders with advance payments, proof approval, order tracking and an owner admin.

## Stack

- **Next.js 16** (App Router, TypeScript, Cache Components) with **Tailwind CSS 4**
- **Supabase**: Postgres with row-level security, Auth (MFA for admins), private Storage
- **Vercel** hosting, **Resend** transactional email
- Payments: bank transfer with receipt verification, plus a hosted gateway (PayHere or WEBXPAY, sandbox first)

## Getting started

```bash
npm install
npx supabase start            # local Postgres, Auth and Storage in Docker; applies supabase/migrations
npx supabase status -o env    # copy API_URL, ANON_KEY and SERVICE_ROLE_KEY into .env.local
cp .env.example .env.local
npm run dev
```

Create the first owner login for the admin at /admin (later staff are added from Admin > Staff & roles):

```bash
node --env-file=.env.local scripts/add-staff.mjs you@example.com "a-strong-password" owner "Your name"
```

Sign-in is two-step: password, then an authenticator app (set up on first sign-in). Local
Supabase has TOTP MFA switched on in `supabase/config.jsonc`; on a hosted project it is on by default.
After changing `config.jsonc`, restart with `npx supabase stop && npx supabase start`.

Open http://localhost:3000. The design system reference is at
http://localhost:3000/style-guide.

## Project layout

```
src/
  app/                 routes (App Router)
    globals.css        design tokens: colours, type scale, spacing, breakpoints
    style-guide/       internal design system page (noindex)
  components/
    brand/             wordmark and MV monogram
    layout/            header (mobile drawer) and footer
    product/           product card, wishlist toggle
    ui/                button, text field, badge, icons
  lib/
    catalogue.ts       catalogue types and lookups; catalogue-data.ts loads it from Supabase (cached)
    money.ts           integer LKR minor units and formatting
    site.ts            site name and navigation
    supabase/          browser and server clients
```

## Design system notes

- Colours follow the spec palette. Warm taupe (#8A796B) is only 3.9:1 on ivory, so small
  secondary text uses `taupe-deep` (#6E6053, 5.7:1). Gold is decorative only.
- Fonts (Cormorant Garamond, Manrope, Pinyon Script) are self-hosted by `next/font`.
- Money is always stored and passed as integer minor units (`lkr(3490)` = `349000`).

## Order flow (step 3)

1. **Checkout** (`/checkout`) submits a pre-order. The server re-validates every design and
   re-prices it from the catalogue; nothing is charged. The browser that submits gets access,
   and the customer is emailed a private link.
2. **Quote**: staff review capacity and issue a versioned quotation (delivery, rush, discount,
   advance, proposed date, validity). The customer accepts it on `/orders/<ref>`.
3. **Advance**: bank transfer with a private receipt upload (staff verify it against the
   statement, or reject with a reason), or PayHere hosted checkout. Only a verified payment
   or a signed PayHere notification credits the order; replayed notifications credit once.
4. **Proofs**: staff upload numbered proof versions per item. The customer approves the exact
   version or requests changes; a new version invalidates older ones.
5. **Production, QC, balance, dispatch**: staff move the order on. Dispatch needs the balance
   verified unless the owner records an authorised exception.

All business rules live in Postgres functions (`supabase/migrations`), each in one transaction.
Tables have row-level security with no public policies; only the server (service role) reads them.
Orders open only with a session token or emailed link, never by reference alone.

With no PayHere credentials in development, `/api/v1/dev/payhere` simulates the hosted checkout
and signed notification so the online path can be tested locally.

## Admin (step 4)

Everything the owner runs day to day is at `/admin`, with no code changes needed:

- **Dashboard**: work by role (to quote, receipts to check, proofs, production, dispatch), upcoming
  and overdue deadlines, cash collected vs booked sales vs outstanding (Asia/Colombo dates),
  recent activity, failed emails with resend.
- **Orders**: searchable queue, CSV export (audited), order workspace with quote, payment
  verification, proofs, status moves, courier and tracking on dispatch, internal notes.
- **Payments** and **Proofs**: queues of what needs checking or drawing next.
- **Products**: draft / publish / archive, price, advance rule, lead time, compatible holders,
  starting design, options included in the price, SEO, photos (alt text, ordering). Publishing
  needs an owner-approved price, description, collection and holders. Slugs lock once published.
- **Collections**, **Materials & options** (labels, prices, hints, colours, offered or hidden;
  new colours, wording and extras can be added), **Settings** (bank details, delivery fee and
  per-district fees, pickup, quote validity, revisions, terms version, contact, pre-launch preview).
- **Staff & roles** (owner, catalogue, designer, finance, fulfilment; add, change role, reset
  authenticator, remove), **Audit log** (append-only), **Account** (change password).

Every edit checks the staff role on the server, refuses stale edits (version conflict), is written
to `audit_logs`, and expires the storefront cache (`updateTag("catalogue")`) so the shop updates at
once. Orders keep their own price snapshot, so catalogue changes never alter an existing order.

Uploads (receipts, proofs, product photos) are checked by size, type and magic bytes, then
re-encoded with `sharp`, which removes EXIF, GPS and other metadata. Product photos go to the
public `product-images` bucket as WebP (max 2000px); receipts and proofs stay private.

## Status

Step 4 of 4 (admin). All prices and product data are illustrative placeholders until the owner
approves them; the shop shows drafts while "pre-launch preview" is on in Settings.
