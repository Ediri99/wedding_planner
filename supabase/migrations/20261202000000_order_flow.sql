-- Maison de Vows order flow (spec sections 10, 11, 12, 16, 17, 18).
--
-- Customers never talk to these tables directly. Every table has row-level
-- security switched on with no policies, so the public anon key and signed-in
-- browser sessions can read nothing. The Next.js server uses the service role
-- key and calls the functions below, which hold the business rules (status
-- transitions, payment credits, proof approval) inside one transaction each.
--
-- Money is integer LKR minor units (LKR 3,490 = 349000). Times are timestamptz.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Raises an error the server maps to an HTTP status (MV400, MV403, MV404, MV409).
create or replace function public.mv_fail(code text, message text) returns void
language plpgsql as $$
begin
  raise exception using errcode = code, message = message;
end $$;

-- ---------------------------------------------------------------------------
-- Staff (admin portal users). Roles from spec section 21. MFA comes with the
-- admin build; for now a staff row is what grants access.
-- ---------------------------------------------------------------------------

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'catalogue', 'designer', 'finance', 'fulfilment')),
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger staff_touch before update on public.staff for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  -- Random, non-sequential reference shown to customers (never the only key to an order).
  public_ref text not null unique check (public_ref ~ '^MDV-[A-Z0-9]{6}$'),
  status text not null default 'awaiting_review' check (status in (
    'awaiting_review', 'quoted', 'awaiting_advance',
    'design_preparation', 'awaiting_approval', 'revision_requested', 'approved',
    'in_production', 'quality_check', 'awaiting_balance', 'ready_for_dispatch',
    'dispatched', 'pickup_ready', 'delivered', 'completed',
    'on_hold', 'cancelled'
  )),
  -- Where to resume after a hold.
  held_from text,
  -- Optimistic concurrency for staff edits (409 when stale).
  version integer not null default 1,

  contact_name text not null check (length(contact_name) between 1 and 120),
  contact_email text not null check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone text not null check (length(contact_phone) between 7 and 20),
  fulfilment text not null check (fulfilment in ('delivery', 'pickup')),
  -- {line1, line2, city, district, postcode}; null for pickup.
  address jsonb,
  event_date date not null,
  required_date date not null check (required_date <= event_date),
  customer_note text check (length(customer_note) <= 1000),

  currency text not null default 'LKR' check (currency = 'LKR'),
  -- Server-computed estimate at submission. The binding price is the accepted quote.
  estimate_subtotal_minor bigint not null check (estimate_subtotal_minor >= 0),
  estimate_delivery_minor bigint not null check (estimate_delivery_minor >= 0),
  estimate_total_minor bigint not null check (estimate_total_minor >= 0),
  estimate_advance_minor bigint not null check (estimate_advance_minor >= 0),
  pricing_version text not null,

  current_quote_id uuid,
  terms_version text not null,
  terms_accepted_at timestamptz not null,
  marketing_opt_in boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((fulfilment = 'pickup') = (address is null))
);
create index orders_status_idx on public.orders (status, required_date);
create index orders_email_idx on public.orders (lower(contact_email));
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  position integer not null check (position >= 1),
  product_code text not null,
  product_slug text not null,
  product_name text not null,
  quantity integer not null check (quantity between 1 and 10),
  -- Immutable snapshot of the customer's design and the price lines it produced.
  config jsonb not null,
  price_lines jsonb not null,
  unit_price_minor bigint not null check (unit_price_minor >= 0),
  line_total_minor bigint not null check (line_total_minor = unit_price_minor * quantity),
  advance_percent integer not null check (advance_percent between 0 and 100),
  created_at timestamptz not null default now(),
  unique (order_id, position)
);
create index order_items_order_idx on public.order_items (order_id);

-- Freeze item snapshots: the price at order time never changes.
create or replace function public.forbid_update() returns trigger
language plpgsql as $$
begin
  raise exception using errcode = 'MV409', message = tg_table_name || ' rows are immutable';
end $$;
create trigger order_items_immutable before update on public.order_items
  for each row execute function public.forbid_update();

-- ---------------------------------------------------------------------------
-- Quotes: versioned, with validity. Accepting one makes it binding.
-- ---------------------------------------------------------------------------

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  version integer not null check (version >= 1),
  status text not null default 'issued' check (status in ('issued', 'accepted', 'superseded')),
  lines jsonb not null,
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  delivery_minor bigint not null default 0 check (delivery_minor >= 0),
  rush_minor bigint not null default 0 check (rush_minor >= 0),
  discount_minor bigint not null default 0 check (discount_minor >= 0 and discount_minor <= subtotal_minor),
  total_minor bigint not null check (total_minor = subtotal_minor + delivery_minor + rush_minor - discount_minor),
  advance_minor bigint not null check (advance_minor >= 0 and advance_minor <= total_minor),
  proposed_date date not null,
  revision_allowance integer not null default 2 check (revision_allowance >= 0),
  valid_until timestamptz not null,
  note text check (length(note) <= 1000),
  issued_by uuid references auth.users (id),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, version)
);
create trigger quotes_touch before update on public.quotes for each row execute function public.touch_updated_at();
alter table public.orders add constraint orders_current_quote_fk
  foreign key (current_quote_id) references public.quotes (id);

-- ---------------------------------------------------------------------------
-- Payments. Only status = 'verified' credits the order. A bank receipt that
-- has been uploaded but not checked is 'submitted' and credits nothing.
-- ---------------------------------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  quote_id uuid not null references public.quotes (id),
  kind text not null check (kind in ('advance', 'balance')),
  method text not null check (method in ('bank_transfer', 'payhere')),
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'LKR' check (currency = 'LKR'),
  status text not null default 'pending' check (status in (
    'pending',    -- created; waiting for a receipt or for the gateway
    'submitted',  -- bank receipt uploaded, waiting for staff to check the statement
    'verified',   -- money confirmed (statement checked, or signed gateway callback)
    'rejected',   -- receipt unreadable or unmatched; reason recorded
    'failed',     -- gateway reported failure
    'cancelled'   -- superseded or abandoned
  )),
  idempotency_key text not null unique,
  provider_ref text unique,
  receipt_path text,
  receipt_uploaded_at timestamptz,
  verified_amount_minor bigint check (verified_amount_minor > 0),
  bank_reference text,
  paid_at timestamptz,
  verified_by uuid references auth.users (id),
  verified_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'verified' or (verified_amount_minor is not null and verified_at is not null)),
  check (status <> 'rejected' or rejection_reason is not null)
);
create index payments_order_idx on public.payments (order_id, status);
create trigger payments_touch before update on public.payments for each row execute function public.touch_updated_at();

-- Raw gateway callbacks, deduplicated. A replayed callback is recorded once.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_key text not null unique,
  payment_id uuid references public.payments (id),
  signature_valid boolean not null,
  outcome text not null,
  payload jsonb not null,
  received_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Proofs: immutable numbered versions per order item, and decisions on them.
-- ---------------------------------------------------------------------------

create table public.proofs (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items (id) on delete restrict,
  order_id uuid not null references public.orders (id) on delete restrict,
  version integer not null check (version >= 1),
  file_path text not null,
  file_mime text not null,
  -- What the customer is approving: names, date, wording, as text.
  spec jsonb not null,
  spec_hash text not null,
  note text check (length(note) <= 1000),
  status text not null default 'current' check (status in ('current', 'superseded', 'approved', 'changes_requested')),
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  unique (order_item_id, version)
);
create index proofs_order_idx on public.proofs (order_id);

create table public.proof_decisions (
  id uuid primary key default gen_random_uuid(),
  proof_id uuid not null references public.proofs (id) on delete restrict,
  order_id uuid not null references public.orders (id) on delete restrict,
  version integer not null,
  decision text not null check (decision in ('approved', 'changes_requested')),
  comment text check (length(comment) <= 1000),
  spec_hash text not null,
  actor text not null,
  created_at timestamptz not null default now(),
  check (decision = 'approved' or length(trim(coalesce(comment, ''))) > 0)
);
create trigger proof_decisions_immutable before update on public.proof_decisions
  for each row execute function public.forbid_update();

-- ---------------------------------------------------------------------------
-- Timeline, customer access, notifications, audit
-- ---------------------------------------------------------------------------

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  kind text not null,
  from_status text,
  to_status text,
  message text,
  -- Internal notes are never shown to the customer.
  internal boolean not null default false,
  actor text not null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);
create trigger order_events_immutable before update on public.order_events
  for each row execute function public.forbid_update();

-- Guest access. Only a SHA-256 hash of each token is stored.
create table public.order_access_tokens (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  token_hash text not null unique,
  purpose text not null check (purpose in ('link', 'session')),
  expires_at timestamptz not null,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index order_access_tokens_order_idx on public.order_access_tokens (order_id);

-- Outbox: each message queued once (dedupe_key), retried on failure.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders (id) on delete restrict,
  channel text not null default 'email' check (channel in ('email')),
  template text not null,
  recipient text not null,
  dedupe_key text not null unique,
  payload jsonb not null default '{}',
  state text not null default 'queued' check (state in ('queued', 'sent', 'failed', 'skipped')),
  attempts integer not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notifications_state_idx on public.notifications (state, created_at);
create trigger notifications_touch before update on public.notifications for each row execute function public.touch_updated_at();

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  changes jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create trigger audit_logs_immutable before update on public.audit_logs
  for each row execute function public.forbid_update();

-- ---------------------------------------------------------------------------
-- Lock everything down: no direct access from the browser roles.
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['staff', 'orders', 'order_items', 'quotes', 'payments', 'payment_events',
    'proofs', 'proof_decisions', 'order_events', 'order_access_tokens', 'notifications', 'audit_logs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Business rules
-- ---------------------------------------------------------------------------

create or replace function public.log_event(
  p_order uuid, p_kind text, p_from text, p_to text, p_message text, p_actor text, p_internal boolean default false
) returns void language sql as $$
  insert into public.order_events (order_id, kind, from_status, to_status, message, actor, internal)
  values (p_order, p_kind, p_from, p_to, p_message, p_actor, p_internal);
$$;

-- What has been paid against the accepted quote.
create or replace function public.order_money(p_order uuid)
returns table (total_minor bigint, advance_minor bigint, credited_minor bigint, outstanding_minor bigint)
language sql stable as $$
  select q.total_minor,
         q.advance_minor,
         coalesce(p.credited, 0),
         greatest(q.total_minor - coalesce(p.credited, 0), 0)
  from public.orders o
  join public.quotes q on q.id = o.current_quote_id and q.status = 'accepted'
  left join lateral (
    select sum(verified_amount_minor) as credited
    from public.payments where order_id = o.id and status = 'verified'
  ) p on true
  where o.id = p_order;
$$;

-- Allowed manual transitions (staff). Automatic ones happen inside the
-- functions that cause them (quote accepted, payment verified, proof decided).
create or replace function public.allowed_transition(p_from text, p_to text, p_fulfilment text)
returns boolean language sql immutable as $$
  select case
    when p_to = 'cancelled' then p_from not in ('completed', 'cancelled', 'delivered')
    when p_to = 'on_hold' then p_from not in ('completed', 'cancelled', 'on_hold')
    else (p_from, p_to) in (
      ('approved', 'in_production'),
      ('in_production', 'quality_check'),
      ('quality_check', 'in_production'),        -- QC failed, rework
      ('quality_check', 'awaiting_balance'),
      ('quality_check', 'ready_for_dispatch'),   -- only if nothing is outstanding (gated below)
      ('ready_for_dispatch', 'dispatched'),
      ('ready_for_dispatch', 'pickup_ready'),
      ('dispatched', 'delivered'),
      ('pickup_ready', 'delivered'),
      ('delivered', 'completed')
    )
    and not (p_to = 'dispatched' and p_fulfilment <> 'delivery')
    and not (p_to = 'pickup_ready' and p_fulfilment <> 'pickup')
  end;
$$;

create or replace function public.create_order(p_order jsonb, p_items jsonb, p_actor text)
returns public.orders language plpgsql as $$
declare
  o public.orders;
  item jsonb;
  pos integer := 0;
begin
  insert into public.orders (
    public_ref, contact_name, contact_email, contact_phone, fulfilment, address,
    event_date, required_date, customer_note, estimate_subtotal_minor, estimate_delivery_minor,
    estimate_total_minor, estimate_advance_minor, pricing_version, terms_version, terms_accepted_at,
    marketing_opt_in
  ) values (
    p_order->>'public_ref', p_order->>'contact_name', lower(p_order->>'contact_email'), p_order->>'contact_phone',
    p_order->>'fulfilment', nullif(p_order->'address', 'null'::jsonb),
    (p_order->>'event_date')::date, (p_order->>'required_date')::date, nullif(p_order->>'customer_note', ''),
    (p_order->>'estimate_subtotal_minor')::bigint, (p_order->>'estimate_delivery_minor')::bigint,
    (p_order->>'estimate_total_minor')::bigint, (p_order->>'estimate_advance_minor')::bigint,
    p_order->>'pricing_version', p_order->>'terms_version', now(),
    coalesce((p_order->>'marketing_opt_in')::boolean, false)
  ) returning * into o;

  for item in select * from jsonb_array_elements(p_items) loop
    pos := pos + 1;
    insert into public.order_items (
      order_id, position, product_code, product_slug, product_name, quantity, config, price_lines,
      unit_price_minor, line_total_minor, advance_percent
    ) values (
      o.id, pos, item->>'product_code', item->>'product_slug', item->>'product_name',
      (item->>'quantity')::integer, item->'config', item->'price_lines',
      (item->>'unit_price_minor')::bigint, (item->>'line_total_minor')::bigint,
      (item->>'advance_percent')::integer
    );
  end loop;
  if pos = 0 then perform public.mv_fail('MV400', 'An order needs at least one item'); end if;

  perform public.log_event(o.id, 'created', null, o.status, 'Request received', p_actor);
  return o;
end $$;

-- Staff issue (or reissue) a quote. Allowed until the advance is paid.
create or replace function public.issue_quote(
  p_order uuid, p_expected_version integer, p_delivery bigint, p_rush bigint, p_discount bigint,
  p_advance bigint, p_proposed_date date, p_valid_until timestamptz, p_revision_allowance integer,
  p_note text, p_actor uuid, p_actor_label text
) returns public.quotes language plpgsql as $$
declare
  o public.orders;
  q public.quotes;
  v_subtotal bigint;
  v_lines jsonb;
  v_next integer;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then perform public.mv_fail('MV404', 'Order not found'); end if;
  if o.version <> p_expected_version then perform public.mv_fail('MV409', 'This order changed since you opened it. Refresh and try again.'); end if;
  if o.status not in ('awaiting_review', 'quoted', 'awaiting_advance') then
    perform public.mv_fail('MV409', 'A quote can only be issued before the advance is paid');
  end if;
  if exists (select 1 from public.payments where order_id = o.id and status in ('verified', 'submitted')) then
    perform public.mv_fail('MV409', 'A payment has already been made or is being checked against the current quote');
  end if;
  if p_valid_until <= now() then perform public.mv_fail('MV400', 'Validity must be in the future'); end if;

  select sum(line_total_minor),
         jsonb_agg(jsonb_build_object('label', product_name || ' × ' || quantity, 'amount', line_total_minor) order by position)
    into v_subtotal, v_lines
    from public.order_items where order_id = o.id;

  if p_discount > v_subtotal then perform public.mv_fail('MV400', 'Discount cannot exceed the subtotal'); end if;
  if p_advance > v_subtotal + p_delivery + p_rush - p_discount then
    perform public.mv_fail('MV400', 'Advance cannot exceed the total');
  end if;

  update public.quotes set status = 'superseded' where order_id = o.id and status in ('issued', 'accepted');
  select coalesce(max(version), 0) + 1 into v_next from public.quotes where order_id = o.id;

  insert into public.quotes (
    order_id, version, lines, subtotal_minor, delivery_minor, rush_minor, discount_minor, total_minor,
    advance_minor, proposed_date, revision_allowance, valid_until, note, issued_by
  ) values (
    o.id, v_next, v_lines, v_subtotal, p_delivery, p_rush, p_discount,
    v_subtotal + p_delivery + p_rush - p_discount, p_advance, p_proposed_date, p_revision_allowance,
    p_valid_until, nullif(trim(p_note), ''), p_actor
  ) returning * into q;

  -- Any unpaid payment requests belonged to the old quote.
  update public.payments set status = 'cancelled' where order_id = o.id and status = 'pending';

  update public.orders set status = 'quoted', current_quote_id = q.id, version = version + 1 where id = o.id;
  perform public.log_event(o.id, 'quote_issued', o.status, 'quoted', 'Quotation version ' || v_next || ' issued', p_actor_label);
  return q;
end $$;

create or replace function public.accept_quote(p_order uuid, p_quote_version integer, p_actor text)
returns public.quotes language plpgsql as $$
declare
  o public.orders;
  q public.quotes;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then perform public.mv_fail('MV404', 'Order not found'); end if;
  select * into q from public.quotes where id = o.current_quote_id for update;
  if o.status <> 'quoted' or q.id is null or q.status <> 'issued' or q.version <> p_quote_version then
    perform public.mv_fail('MV409', 'This quotation has changed. Please review the latest version.');
  end if;
  if q.valid_until <= now() then
    perform public.mv_fail('MV409', 'This quotation has expired. Ask us to reissue it.');
  end if;
  update public.quotes set status = 'accepted', accepted_at = now() where id = q.id returning * into q;
  update public.orders set status = 'awaiting_advance', version = version + 1 where id = o.id;
  perform public.log_event(o.id, 'quote_accepted', 'quoted', 'awaiting_advance', 'Quotation version ' || q.version || ' accepted', p_actor);
  return q;
end $$;

-- Creates (or returns the open) payment request for the amount now due.
create or replace function public.request_payment(
  p_order uuid, p_kind text, p_method text, p_idempotency_key text
) returns public.payments language plpgsql as $$
declare
  o public.orders;
  m record;
  p public.payments;
  v_due bigint;
begin
  select * into p from public.payments where idempotency_key = p_idempotency_key;
  if found then return p; end if;

  select * into o from public.orders where id = p_order for update;
  if not found then perform public.mv_fail('MV404', 'Order not found'); end if;
  select * into m from public.order_money(o.id);
  if m.total_minor is null then perform public.mv_fail('MV409', 'Accept the quotation before paying'); end if;

  if p_kind = 'advance' then
    if o.status <> 'awaiting_advance' then perform public.mv_fail('MV409', 'No advance is due on this order'); end if;
    v_due := m.advance_minor - m.credited_minor;
  elsif p_kind = 'balance' then
    if o.status <> 'awaiting_balance' then perform public.mv_fail('MV409', 'The balance is not due yet'); end if;
    v_due := m.outstanding_minor;
  else
    perform public.mv_fail('MV400', 'Unknown payment kind');
  end if;
  if v_due <= 0 then perform public.mv_fail('MV409', 'Nothing is due right now'); end if;

  -- A receipt already waiting for checks blocks a second request.
  if exists (select 1 from public.payments where order_id = o.id and kind = p_kind and status = 'submitted') then
    perform public.mv_fail('MV409', 'We are checking your receipt. We will be in touch once it is verified.');
  end if;

  -- Reuse an open request for the same method and amount.
  select * into p from public.payments
   where order_id = o.id and kind = p_kind and method = p_method and status = 'pending' and amount_minor = v_due
   order by created_at desc limit 1;
  if found then return p; end if;

  update public.payments set status = 'cancelled'
   where order_id = o.id and kind = p_kind and status = 'pending';

  insert into public.payments (order_id, quote_id, kind, method, amount_minor, idempotency_key)
  values (o.id, o.current_quote_id, p_kind, p_method, v_due, p_idempotency_key)
  returning * into p;
  return p;
end $$;

create or replace function public.attach_receipt(p_payment uuid, p_path text, p_actor text)
returns public.payments language plpgsql as $$
declare p public.payments;
begin
  select * into p from public.payments where id = p_payment for update;
  if not found then perform public.mv_fail('MV404', 'Payment not found'); end if;
  if p.method <> 'bank_transfer' or p.status not in ('pending', 'rejected') then
    perform public.mv_fail('MV409', 'This payment is not waiting for a receipt');
  end if;
  update public.payments
     set status = 'submitted', receipt_path = p_path, receipt_uploaded_at = now(), rejection_reason = null
   where id = p.id returning * into p;
  perform public.log_event(p.order_id, 'receipt_uploaded', null, null,
    'Bank transfer receipt received for the ' || p.kind || '. We will confirm once verified.', p_actor);
  return p;
end $$;

-- After money is credited, move the order on if the amount due is covered.
create or replace function public.advance_after_credit(p_order uuid, p_actor text)
returns void language plpgsql as $$
declare
  o public.orders;
  m record;
begin
  select * into o from public.orders where id = p_order for update;
  select * into m from public.order_money(p_order);
  if o.status = 'awaiting_advance' and m.credited_minor >= m.advance_minor then
    update public.orders set status = 'design_preparation', version = version + 1 where id = o.id;
    perform public.log_event(o.id, 'status', o.status, 'design_preparation', 'Advance confirmed. We are preparing your design proof.', p_actor);
  elsif o.status = 'awaiting_balance' and m.outstanding_minor = 0 then
    update public.orders set status = 'ready_for_dispatch', version = version + 1 where id = o.id;
    perform public.log_event(o.id, 'status', o.status, 'ready_for_dispatch', 'Balance confirmed. Your order is ready to go.', p_actor);
  end if;
end $$;

create or replace function public.verify_payment(
  p_payment uuid, p_amount bigint, p_bank_reference text, p_paid_at timestamptz, p_actor uuid, p_actor_label text
) returns public.payments language plpgsql as $$
declare p public.payments;
begin
  select * into p from public.payments where id = p_payment for update;
  if not found then perform public.mv_fail('MV404', 'Payment not found'); end if;
  if p.method <> 'bank_transfer' or p.status <> 'submitted' then
    perform public.mv_fail('MV409', 'Only a submitted bank receipt can be verified');
  end if;
  if p_amount is null or p_amount <= 0 then perform public.mv_fail('MV400', 'Enter the amount shown on the bank statement'); end if;
  if length(trim(coalesce(p_bank_reference, ''))) = 0 then perform public.mv_fail('MV400', 'Enter the bank reference'); end if;
  update public.payments
     set status = 'verified', verified_amount_minor = p_amount, bank_reference = trim(p_bank_reference),
         paid_at = p_paid_at, verified_by = p_actor, verified_at = now()
   where id = p.id returning * into p;
  perform public.log_event(p.order_id, 'payment_verified', null, null,
    'Bank transfer of ' || p.kind || ' verified', p_actor_label);
  insert into public.audit_logs (actor, action, entity_type, entity_id, changes)
  values (p_actor_label, 'payment.verify', 'payment', p.id,
          jsonb_build_object('amount_minor', p_amount, 'bank_reference', p.bank_reference, 'paid_at', p_paid_at));
  perform public.advance_after_credit(p.order_id, p_actor_label);
  return p;
end $$;

create or replace function public.reject_payment(p_payment uuid, p_reason text, p_actor uuid, p_actor_label text)
returns public.payments language plpgsql as $$
declare p public.payments;
begin
  select * into p from public.payments where id = p_payment for update;
  if not found then perform public.mv_fail('MV404', 'Payment not found'); end if;
  if p.status <> 'submitted' then perform public.mv_fail('MV409', 'Only a submitted receipt can be rejected'); end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then perform public.mv_fail('MV400', 'Give the customer a reason'); end if;
  update public.payments set status = 'rejected', rejection_reason = trim(p_reason) where id = p.id returning * into p;
  perform public.log_event(p.order_id, 'payment_rejected', null, null,
    'We could not match your receipt: ' || p.rejection_reason, p_actor_label);
  insert into public.audit_logs (actor, action, entity_type, entity_id, changes)
  values (p_actor_label, 'payment.reject', 'payment', p.id, jsonb_build_object('reason', p.rejection_reason));
  return p;
end $$;

-- Signed gateway callback. Idempotent on event_key; a duplicate credits nothing.
create or replace function public.record_gateway_event(
  p_provider text, p_event_key text, p_payment uuid, p_signature_valid boolean,
  p_success boolean, p_failed boolean, p_amount bigint, p_currency text, p_provider_ref text, p_payload jsonb
) returns text language plpgsql as $$
declare
  p public.payments;
  v_outcome text;
begin
  -- Serialise callbacks for the same payment.
  select * into p from public.payments where id = p_payment for update;

  if exists (select 1 from public.payment_events where event_key = p_event_key) then
    return 'duplicate';
  end if;

  if not p_signature_valid then
    v_outcome := 'bad_signature';
  elsif p.id is null then
    v_outcome := 'unknown_payment';
  elsif p.method <> p_provider then
    v_outcome := 'wrong_method';
  elsif p_success and (p_amount <> p.amount_minor or p_currency <> p.currency) then
    v_outcome := 'amount_mismatch';
  elsif p_success and p.status = 'verified' then
    v_outcome := 'already_verified';
  elsif p_success and p.status in ('pending', 'failed', 'cancelled') then
    update public.payments
       set status = 'verified', verified_amount_minor = p_amount, provider_ref = p_provider_ref,
           paid_at = now(), verified_at = now()
     where id = p.id;
    perform public.log_event(p.order_id, 'payment_verified', null, null,
      'Online payment of ' || p.kind || ' confirmed', p_provider);
    perform public.advance_after_credit(p.order_id, p_provider);
    v_outcome := 'credited';
  elsif p_failed and p.status = 'pending' then
    update public.payments set status = 'failed', provider_ref = coalesce(p_provider_ref, provider_ref) where id = p.id;
    v_outcome := 'failed';
  else
    v_outcome := 'ignored';
  end if;

  insert into public.payment_events (provider, event_key, payment_id, signature_valid, outcome, payload)
  values (p_provider, p_event_key, p.id, p_signature_valid, v_outcome, p_payload);
  return v_outcome;
end $$;

-- A designer uploads a new proof version for one item.
create or replace function public.add_proof(
  p_item uuid, p_file_path text, p_mime text, p_spec jsonb, p_spec_hash text, p_note text,
  p_actor uuid, p_actor_label text
) returns public.proofs language plpgsql as $$
declare
  i public.order_items;
  o public.orders;
  pr public.proofs;
  v_next integer;
begin
  select * into i from public.order_items where id = p_item;
  if not found then perform public.mv_fail('MV404', 'Item not found'); end if;
  select * into o from public.orders where id = i.order_id for update;
  if o.status not in ('design_preparation', 'awaiting_approval', 'revision_requested', 'approved') then
    perform public.mv_fail('MV409', 'Proofs can be shared after the advance is verified and before production starts');
  end if;

  -- A new version invalidates any earlier approval.
  update public.proofs set status = 'superseded' where order_item_id = i.id and status in ('current', 'approved', 'changes_requested');
  select coalesce(max(version), 0) + 1 into v_next from public.proofs where order_item_id = i.id;
  insert into public.proofs (order_item_id, order_id, version, file_path, file_mime, spec, spec_hash, note, created_by)
  values (i.id, o.id, v_next, p_file_path, p_mime, p_spec, p_spec_hash, nullif(trim(p_note), ''), p_actor)
  returning * into pr;

  if o.status <> 'awaiting_approval' then
    update public.orders set status = 'awaiting_approval', version = version + 1 where id = o.id;
    perform public.log_event(o.id, 'status', o.status, 'awaiting_approval', 'Your design proof is ready. Please check names and dates.', p_actor_label);
  else
    update public.orders set version = version + 1 where id = o.id;
    perform public.log_event(o.id, 'proof', null, null, 'Proof version ' || v_next || ' shared for ' || i.product_name, p_actor_label);
  end if;
  return pr;
end $$;

-- Customer approves or asks for changes. Only the current version can be decided.
create or replace function public.decide_proof(
  p_proof uuid, p_version integer, p_decision text, p_comment text, p_actor text
) returns public.proofs language plpgsql as $$
declare
  pr public.proofs;
  o public.orders;
  v_latest integer;
  v_open integer;
begin
  select * into pr from public.proofs where id = p_proof;
  if not found then perform public.mv_fail('MV404', 'Proof not found'); end if;
  select * into o from public.orders where id = pr.order_id for update;
  select * into pr from public.proofs where id = p_proof for update;
  select max(version) into v_latest from public.proofs where order_item_id = pr.order_item_id;

  if pr.version <> p_version or pr.version <> v_latest or pr.status <> 'current' or o.status <> 'awaiting_approval' then
    perform public.mv_fail('MV409', 'This proof has been replaced or already decided. Refresh to see the latest version.');
  end if;
  if p_decision = 'changes_requested' and length(trim(coalesce(p_comment, ''))) = 0 then
    perform public.mv_fail('MV400', 'Tell us what to change');
  end if;

  insert into public.proof_decisions (proof_id, order_id, version, decision, comment, spec_hash, actor)
  values (pr.id, pr.order_id, pr.version, p_decision, nullif(trim(p_comment), ''), pr.spec_hash, p_actor);
  update public.proofs set status = p_decision where id = pr.id returning * into pr;

  if p_decision = 'changes_requested' then
    update public.orders set status = 'revision_requested', version = version + 1 where id = o.id;
    perform public.log_event(o.id, 'status', o.status, 'revision_requested', 'Changes requested on proof version ' || pr.version, p_actor);
  else
    -- Every item needs its latest proof approved.
    select count(*) into v_open
      from public.order_items it
      where it.order_id = o.id and not exists (
        select 1 from public.proofs x
        where x.order_item_id = it.id and x.status = 'approved'
          and x.version = (select max(version) from public.proofs y where y.order_item_id = it.id)
      );
    if v_open = 0 then
      update public.orders set status = 'approved', version = version + 1 where id = o.id;
      perform public.log_event(o.id, 'status', o.status, 'approved', 'Your design is approved. We are preparing your ring plate.', p_actor);
    else
      update public.orders set version = version + 1 where id = o.id;
      perform public.log_event(o.id, 'proof', null, null, 'Proof version ' || pr.version || ' approved', p_actor);
    end if;
  end if;
  return pr;
end $$;

-- Staff move an order along. Gates from spec section 12.
create or replace function public.transition_order(
  p_order uuid, p_expected_version integer, p_to text, p_reason text, p_exception boolean,
  p_actor uuid, p_actor_label text
) returns public.orders language plpgsql as $$
declare
  o public.orders;
  m record;
  v_to text := p_to;
  v_from text;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then perform public.mv_fail('MV404', 'Order not found'); end if;
  if o.version <> p_expected_version then perform public.mv_fail('MV409', 'This order changed since you opened it. Refresh and try again.'); end if;
  v_from := o.status;

  if p_to = 'resume' then
    if o.status <> 'on_hold' then perform public.mv_fail('MV409', 'Order is not on hold'); end if;
    v_to := o.held_from;
  elsif not public.allowed_transition(o.status, p_to, o.fulfilment) then
    perform public.mv_fail('MV409', 'Cannot move from ' || o.status || ' to ' || p_to);
  end if;

  if v_to in ('on_hold', 'cancelled') and length(trim(coalesce(p_reason, ''))) = 0 then
    perform public.mv_fail('MV400', 'A reason is required');
  end if;

  select * into m from public.order_money(o.id);
  if v_to = 'awaiting_balance' and coalesce(m.outstanding_minor, 0) = 0 then
    v_to := 'ready_for_dispatch';
  end if;
  if v_to = 'ready_for_dispatch' and o.status = 'quality_check' and coalesce(m.outstanding_minor, 0) > 0 then
    v_to := 'awaiting_balance';
  end if;
  -- Dispatch gate: QC passed (we only reach ready_for_dispatch through QC) and balance zero,
  -- unless the owner records an authorised exception.
  if v_to in ('dispatched', 'pickup_ready') and coalesce(m.outstanding_minor, 0) > 0 and not coalesce(p_exception, false) then
    perform public.mv_fail('MV409', 'The balance must be verified before dispatch, unless you record an authorised exception');
  end if;
  if coalesce(p_exception, false) and length(trim(coalesce(p_reason, ''))) = 0 then
    perform public.mv_fail('MV400', 'Record why the exception is authorised');
  end if;

  update public.orders
     set status = v_to,
         held_from = case when v_to = 'on_hold' then v_from else null end,
         version = version + 1
   where id = o.id returning * into o;
  perform public.log_event(o.id, 'status', v_from, v_to,
                           nullif(trim(p_reason), ''), p_actor_label);
  insert into public.audit_logs (actor, action, entity_type, entity_id, changes)
  values (p_actor_label, 'order.transition', 'order', o.id,
          jsonb_build_object('to', v_to, 'reason', p_reason, 'exception', coalesce(p_exception, false)));
  return o;
end $$;

-- Only the server (service role) may call these.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'mv_fail', 'log_event', 'order_money', 'allowed_transition', 'create_order', 'issue_quote', 'accept_quote',
      'request_payment', 'attach_receipt', 'advance_after_credit', 'verify_payment', 'reject_payment',
      'record_gateway_event', 'add_proof', 'decide_proof', 'transition_order', 'touch_updated_at', 'forbid_update')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Private storage for receipts and proofs (served only through signed URLs).
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('receipts', 'receipts', false, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('proofs', 'proofs', false, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;
