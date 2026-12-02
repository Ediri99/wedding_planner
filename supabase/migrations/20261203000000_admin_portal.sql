-- Maison de Vows admin portal (spec sections 13, 16, 17, 21, 37 to 40).
--
-- The catalogue (collections, products, images, customization options) and
-- the business settings move out of the code and into these tables, so the
-- owner can change them from /admin without a deploy. Like the order tables,
-- every table here has row-level security on with no policies: only the
-- Next.js server (service role) reads or writes them, after checking the
-- staff member's role.

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null check (length(name) between 1 and 80),
  headline text not null default '' check (length(headline) <= 120),
  description text not null default '' check (length(description) <= 600),
  status text not null default 'published' check (status in ('published', 'hidden')),
  sort_order integer not null default 0,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger collections_touch before update on public.collections for each row execute function public.touch_updated_at();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9-]{1,19}$'),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null check (length(name) between 1 and 80),
  base_price_minor bigint not null check (base_price_minor >= 0),
  direction text not null default '' check (length(direction) <= 120),
  description text not null default '' check (length(description) <= 1200),
  highlights text[] not null default '{}' check (cardinality(highlights) <= 8),
  collection_id uuid references public.collections (id) on delete restrict,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  -- Shown with a "concept image" label until original photography is added.
  is_concept boolean not null default true,
  -- Option ids included in the base price (no extra charge).
  included text[] not null default '{}',
  -- Ring holder ids this design can take (per-design compatibility).
  holders text[] not null default '{}',
  advance_percent integer not null default 50 check (advance_percent between 0 and 100),
  lead_time_weeks integer not null default 3 check (lead_time_weeks between 1 and 26),
  -- The design's starting configuration (shape, mirror, flowers ...).
  defaults jsonb not null default '{}',
  seo_title text check (length(seo_title) <= 70),
  seo_description text check (length(seo_description) <= 170),
  -- The owner has approved this price after costing. Required to publish.
  price_confirmed boolean not null default false,
  sort_order integer not null default 0,
  version integer not null default 1,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_status_idx on public.products (status, sort_order);
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null,
  alt text not null check (length(alt) between 1 and 200),
  width integer,
  height integer,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- Customization option values, grouped by the design field they set.
-- Order items keep their own snapshot, so editing a price or label here never
-- changes an existing order.
create table public.option_values (
  group_key text not null check (group_key in (
    'size', 'shape', 'mirror', 'flowers', 'arrangement', 'border', 'holder', 'holderColour',
    'letteringStyle', 'font', 'letteringColour', 'finish', 'quotation', 'religious', 'extras'
  )),
  id text not null check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) <= 40),
  label text not null check (length(label) between 1 and 80),
  price_minor bigint not null default 0 check (price_minor >= 0),
  hint text check (length(hint) <= 120),
  color text check (color ~ '^#[0-9a-fA-F]{6}$'),
  active boolean not null default true,
  sort_order integer not null default 0,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (group_key, id)
);
create trigger option_values_touch before update on public.option_values for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Settings (key/value, versioned) and shipments
-- ---------------------------------------------------------------------------

create table public.settings (
  key text primary key,
  value jsonb not null,
  version integer not null default 1,
  updated_by text,
  updated_at timestamptz not null default now()
);
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  mode text not null check (mode in ('courier', 'pickup', 'hand_delivery')),
  courier text check (length(courier) <= 80),
  tracking_ref text check (length(tracking_ref) <= 80),
  note text check (length(note) <= 500),
  created_by text not null,
  created_at timestamptz not null default now()
);
create index shipments_order_idx on public.shipments (order_id, created_at);

-- Values with confirmed = false are placeholders the owner must replace
-- before launch (spec section 46). Money is in minor units.
insert into public.settings (key, value) values ('business', jsonb_build_object(
  'bank', jsonb_build_object(
    'confirmed', false,
    'accountName', 'Maison de Vows (TBD)',
    'bankName', 'Bank name (TBD)',
    'branch', 'Branch (TBD)',
    'accountNumber', '0000 0000 0000'
  ),
  'deliveryFee', 35000,
  'districtFees', '{}'::jsonb,
  'pickup', jsonb_build_object('confirmed', false, 'address', 'Pickup address (TBD), Colombo', 'hours', 'By appointment'),
  'quoteValidDays', 5,
  'revisionAllowance', 2,
  'termsVersion', 'draft-2026-12-02',
  'supportEmail', 'hello@maisondevows.lk (TBD)',
  'supportPhone', '',
  'showDrafts', true
)) on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Lock down, as for the order tables
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['collections', 'products', 'product_images', 'option_values', 'settings', 'shipments']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Product photographs are public (they are the shop window). They are
-- re-encoded without EXIF or location data before upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Seed: the prototype catalogue (illustrative prices, owner to confirm).

insert into public.option_values (group_key, id, label, price_minor, hint, color, sort_order) values
  ('size', '10in', '10-inch mirror', 0, 'Our standard plate', null, 1),
  ('size', '12in', '12-inch mirror', 60000, 'More room for flowers', null, 2),
  ('shape', 'round', 'Round', 0, null, null, 1),
  ('shape', 'oval', 'Oval', 0, null, null, 2),
  ('shape', 'square', 'Soft square', 0, null, null, 3),
  ('shape', 'heart', 'Heart', 30000, null, null, 4),
  ('mirror', 'silver', 'Silver mirror', 0, null, '#dfe3e6', 1),
  ('mirror', 'gold', 'Gold mirror', 20000, null, '#e3cf9f', 2),
  ('mirror', 'rose', 'Rose gold mirror', 20000, null, '#e8c3b8', 3),
  ('flowers', 'none', 'No flowers', 0, null, null, 1),
  ('flowers', 'pearl-sprays', 'Pearl sprays', 0, null, null, 2),
  ('flowers', 'pearl-blooms', 'Pearlescent blooms', 0, null, null, 3),
  ('flowers', 'ivory-roses', 'Ivory roses', 0, null, null, 4),
  ('flowers', 'burgundy-roses', 'Burgundy & ivory roses', 0, null, null, 5),
  ('flowers', 'greenery', 'Botanical greenery', 0, null, null, 6),
  ('flowers', 'crystal', 'Crystal flowers', 35000, null, null, 7),
  ('flowers', 'symbols', 'Hearts & infinity', 0, null, null, 8),
  ('arrangement', 'crescent', 'Crescent', 0, 'A soft curve along the lower edge', null, 1),
  ('arrangement', 'corners', 'Two corners', 0, 'Balanced clusters, top and bottom', null, 2),
  ('arrangement', 'wreath', 'Full wreath', 25000, 'Flowers all the way round', null, 3),
  ('border', 'classic', 'Classic gold line', 0, null, null, 1),
  ('border', 'lace', 'Scalloped lace', 40000, null, null, 2),
  ('border', 'pearl', 'Pearl edge', 40000, null, null, 3),
  ('holder', 'boxes', 'Velvet ring boxes', 0, null, null, 1),
  ('holder', 'cushions', 'Satin cushions', 0, null, null, 2),
  ('holder', 'ribbons', 'Ribbon holders', 0, null, null, 3),
  ('holder', 'shell', 'Shell holder', 50000, null, null, 4),
  ('holderColour', 'ivory', 'Ivory', 0, null, '#f4eee2', 1),
  ('holderColour', 'white', 'White', 0, null, '#ffffff', 2),
  ('holderColour', 'blush', 'Blush', 0, null, '#e6c4bd', 3),
  ('holderColour', 'burgundy', 'Burgundy', 0, null, '#702d40', 4),
  ('holderColour', 'sage', 'Sage', 0, null, '#a9b59b', 5),
  ('letteringStyle', 'names', 'Full names', 0, null, null, 1),
  ('letteringStyle', 'initials', 'Initials', 0, null, null, 2),
  ('font', 'script', 'Script', 0, null, null, 1),
  ('font', 'serif', 'Classic serif', 0, null, null, 2),
  ('font', 'modern', 'Modern', 0, null, null, 3),
  ('letteringColour', 'espresso', 'Espresso', 0, null, '#302822', 1),
  ('letteringColour', 'burgundy', 'Burgundy', 0, null, '#702d40', 2),
  ('letteringColour', 'gold', 'Gold', 0, null, '#a8884c', 3),
  ('letteringColour', 'white', 'White', 0, null, '#ffffff', 4),
  ('finish', 'standard', 'Standard lettering', 0, null, null, 1),
  ('finish', 'mirror', 'Raised mirror acrylic', 30000, null, null, 2),
  ('quotation', 'none', 'No quotation', 0, null, null, 1),
  ('quotation', 'q1', 'Two hearts, one forever', 0, null, null, 2),
  ('quotation', 'q2', 'With this ring, I thee wed', 0, null, null, 3),
  ('quotation', 'q3', 'Forever starts today', 0, null, null, 4),
  ('quotation', 'custom', 'Write my own', 0, null, null, 5),
  ('religious', 'none', 'None', 0, null, null, 1),
  ('religious', 'blessing', 'With God''s blessing', 0, null, null, 2),
  ('religious', 'bismillah', 'Bismillah', 0, null, null, 3),
  ('religious', 'custom', 'Write my own', 0, null, null, 4),
  ('extras', 'giftbox', 'Keepsake gift box', 45000, null, null, 1),
  ('extras', 'stand', 'Display stand', 30000, null, null, 2),
  ('extras', 'travel', 'Padded travel case', 35000, null, null, 3)
on conflict do nothing;

insert into public.collections (slug, name, headline, description, sort_order) values
  ('vintage-signature', 'Vintage Signature', 'A timeless beginning', 'Lace, pearls and soft ivory, inspired by heirloom veils and the quiet glamour of a classic church wedding.', 1),
  ('romance-in-bloom', 'Romance in Bloom', 'Gathered like a bridal bouquet', 'Roses, greenery and little symbols of love, for couples who want their plate to feel fresh-cut and joyful.', 2),
  ('modern-heirloom', 'Modern Heirloom', 'Clean lines, lasting shine', 'Gold mirror, crystal and restrained detail. Elegant enough for a grand ballroom, simple enough to keep for ever.', 3)
on conflict do nothing;

insert into public.products (code, slug, name, base_price_minor, direction, description, highlights, collection_id, status, is_concept, included, holders, advance_percent, lead_time_weeks, defaults, sort_order) values
  ('MDV-001', 'la-dentelle', 'La Dentelle', 349000, 'Lace, pearls, velvet boxes', 'A silver mirror framed in scalloped lace, with sprays of pearls and two ivory velvet boxes to hold your rings during the ceremony.', array['10-inch mirror', 'Scalloped lace', 'Pearl sprays', 'Velvet ring boxes']::text[], (select id from public.collections where slug = 'vintage-signature'), 'draft', true, array['lace']::text[], array['boxes', 'cushions', 'ribbons']::text[], 60, 3, '{"border":"lace","flowers":"pearl-sprays","arrangement":"crescent","holder":"boxes","holderColour":"ivory"}'::jsonb, 1),
  ('MDV-002', 'fleur-de-perle', 'Fleur de Perle', 349000, 'Pearlescent flowers, white boxes', 'Pearlescent blooms circle a bright silver mirror, finished with a pearl edge and crisp white ring boxes.', array['10-inch mirror', 'Pearl edge', 'Pearlescent blooms', 'White ring boxes']::text[], (select id from public.collections where slug = 'vintage-signature'), 'draft', true, array['pearl']::text[], array['boxes', 'cushions', 'shell']::text[], 60, 3, '{"border":"pearl","flowers":"pearl-blooms","arrangement":"wreath","holder":"boxes","holderColour":"white"}'::jsonb, 2),
  ('MDV-003', 'rouge-damour', 'Rouge d’Amour', 199000, 'Burgundy and ivory roses', 'Deep burgundy and ivory roses gathered on one side of the mirror, with soft satin cushions for the rings.', array['10-inch mirror', 'Burgundy & ivory roses', 'Satin cushions']::text[], (select id from public.collections where slug = 'romance-in-bloom'), 'draft', true, array[]::text[], array['cushions', 'boxes', 'ribbons']::text[], 50, 2, '{"border":"classic","flowers":"burgundy-roses","arrangement":"crescent","holder":"cushions","holderColour":"ivory","letteringColour":"burgundy"}'::jsonb, 3),
  ('MDV-004', 'la-perle-royale', 'La Perle Royale', 449000, 'Shell holder, pearl embellishments', 'An oval gold mirror edged in pearls, with a hand-finished shell that opens to hold both rings.', array['10-inch oval mirror', 'Gold mirror', 'Pearl edge', 'Shell holder']::text[], (select id from public.collections where slug = 'vintage-signature'), 'draft', true, array['pearl', 'gold', 'shell']::text[], array['shell', 'boxes', 'cushions']::text[], 60, 4, '{"shape":"oval","mirror":"gold","border":"pearl","flowers":"pearl-sprays","arrangement":"corners","holder":"shell","holderColour":"ivory"}'::jsonb, 4),
  ('MDV-005', 'eternite', 'Éternité', 399000, 'White and gold, dual slot', 'White blooms and a gold mirror in perfect balance, with two matching slots so each ring has its own place.', array['10-inch mirror', 'Gold mirror', 'Ivory roses', 'Dual ring slot']::text[], (select id from public.collections where slug = 'modern-heirloom'), 'draft', true, array['gold']::text[], array['boxes', 'cushions']::text[], 60, 3, '{"mirror":"gold","border":"classic","flowers":"ivory-roses","arrangement":"corners","holder":"boxes","holderColour":"white","letteringColour":"espresso","font":"serif"}'::jsonb, 5),
  ('MDV-006', 'jardin-secret', 'Jardin Secret', 199000, 'Botanical, ribbon holders', 'Trailing greenery on a silver mirror, with sage satin ribbons tied to keep the rings safe.', array['10-inch mirror', 'Botanical greenery', 'Ribbon holders']::text[], (select id from public.collections where slug = 'romance-in-bloom'), 'draft', true, array[]::text[], array['ribbons', 'cushions']::text[], 50, 2, '{"border":"classic","flowers":"greenery","arrangement":"crescent","holder":"ribbons","holderColour":"sage","font":"serif"}'::jsonb, 6),
  ('MDV-007', 'bijou-royal', 'Bijou Royal', 349000, 'Crystal flowers, burgundy boxes', 'Crystal flowers catch the light on a soft square mirror, set off by rich burgundy velvet ring boxes.', array['10-inch soft square mirror', 'Crystal flowers', 'Burgundy ring boxes']::text[], (select id from public.collections where slug = 'modern-heirloom'), 'draft', true, array['crystal']::text[], array['boxes', 'cushions']::text[], 60, 3, '{"shape":"square","border":"classic","flowers":"crystal","arrangement":"corners","holder":"boxes","holderColour":"burgundy"}'::jsonb, 7),
  ('MDV-008', 'lequation-damour', 'L’Équation d’Amour', 399000, 'Romantic symbols', 'A heart-shaped rose gold mirror scattered with little hearts and infinity signs, because one plus one is for ever.', array['10-inch heart mirror', 'Rose gold mirror', 'Hearts & infinity']::text[], (select id from public.collections where slug = 'romance-in-bloom'), 'draft', true, array['heart', 'rose']::text[], array['cushions', 'boxes', 'ribbons']::text[], 50, 3, '{"shape":"heart","mirror":"rose","border":"classic","flowers":"symbols","arrangement":"wreath","holder":"cushions","holderColour":"blush","font":"modern"}'::jsonb, 8)
on conflict do nothing;
