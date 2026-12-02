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

Create a staff login for the interim order console at /admin:

```bash
node --env-file=.env.local scripts/add-staff.mjs you@example.com "a-strong-password" owner "Your name"
```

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
    catalogue.ts       placeholder catalogue (illustrative prices, to move to Supabase)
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

## Status

Step 3 of 4 (order flow). Step 1 (scaffold and design system). All prices and product data are
illustrative placeholders until the owner approves them.
