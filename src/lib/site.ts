export const site = {
  name: "Maison de Vows",
  tagline: "Little details. Eternal memories.",
  description:
    "Personalised wedding and engagement ring plates, handcrafted in Sri Lanka and created for your moment.",
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.NEXT_PUBLIC_VERCEL_URL ? `https://${process.env.NEXT_PUBLIC_VERCEL_URL}` : "http://localhost:3000"),
  /**
   * Search engines may index the site only when this is explicitly "true" (production at launch).
   * Staging and preview deployments stay out of search results.
   */
  indexable: process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true",
};

/** Public navigation (spec section 07). */
export const mainNav = [
  { label: "Shop", href: "/shop" },
  { label: "Collections", href: "/collections" },
  { label: "Bespoke", href: "/bespoke" },
  { label: "How it works", href: "/how-it-works" },
  { label: "About", href: "/about" },
] as const;

export const footerNav = [
  {
    heading: "Discover",
    links: [
      { label: "Gallery", href: "/gallery" },
      { label: "Reviews", href: "/reviews" },
      { label: "FAQ", href: "/faq" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    heading: "Orders",
    links: [
      { label: "Track an order", href: "/track" },
      { label: "Delivery", href: "/delivery" },
      { label: "Refunds", href: "/refunds" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
      { label: "Cookie preferences", href: "/cookies" },
    ],
  },
] as const;
