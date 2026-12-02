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
cp .env.example .env.local   # fill in Supabase keys when ready
npm run dev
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

## Status

Step 1 of 4 (scaffold and design system). All prices and product data are
illustrative placeholders until the owner approves them.
