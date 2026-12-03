-- ============================================================
-- Migration: Create orders table
-- Description: Stores online (Razorpay) and WhatsApp customer orders
-- ============================================================

create table if not exists public.orders (
  id                 text        primary key,
  order_id           text        not null unique,
  payment_id         text,
  payment_method     text        not null default 'ONLINE_RAZORPAY',
  payment_status     text        not null default 'PENDING',
  fulfillment_status text        not null default 'NEW',
  amount_in_inr      numeric     not null default 0,
  currency           text        not null default 'INR',
  items_summary      text        not null default '',
  items              jsonb       not null default '[]'::jsonb,
  customer_name      text        not null default '',
  customer_phone     text        not null default '',
  customer_email     text        not null default '',
  shipping_address   text        not null default '',
  shipping_landmark  text,
  shipping_city      text        not null default '',
  shipping_state     text        not null default '',
  shipping_pincode   text        not null default '',
  order_notes        text,
  delivery_partner   text,
  awb_number         text,
  shipped_at         timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

alter table public.orders enable row level security;

create policy "Authenticated users can manage orders"
  on public.orders
  for all
  to authenticated
  using (true)
  with check (true);

create index if not exists idx_orders_created_at
  on public.orders (created_at desc);
