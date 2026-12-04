-- ============================================================
-- Migration: Create coupons and coupon redemptions
-- Description: Admin-managed discount codes. Coupons are only read and
-- written through server routes using the service role key, so RLS stays
-- enabled with no public policies.
-- ============================================================

create table if not exists public.coupons (
  id                  uuid        primary key default gen_random_uuid(),
  code                text        not null unique,
  title               text        not null default '',
  discount_type       text        not null default 'percentage'
                      check (discount_type in ('percentage', 'flat')),
  discount_value      numeric     not null check (discount_value > 0),
  max_discount_cap    numeric     check (max_discount_cap is null or max_discount_cap > 0),
  min_order_subtotal  numeric     not null default 0 check (min_order_subtotal >= 0),
  applies_to          text        not null default 'all'
                      check (applies_to in ('all', 'category')),
  category_slug      text,
  usage_limit         integer     check (usage_limit is null or usage_limit > 0),
  starts_at           timestamptz,
  expires_at          timestamptz,
  customer_description text       not null default '',
  is_active           boolean     not null default true,
  show_as_chip        boolean     not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint coupons_percentage_range check (discount_type <> 'percentage' or discount_value <= 100),
  constraint coupons_category_requires_slug check (applies_to <> 'category' or category_slug is not null),
  constraint coupons_window_order check (expires_at is null or starts_at is null or expires_at > starts_at)
);

create table if not exists public.coupon_redemptions (
  order_id        text        primary key,
  coupon_id       uuid        not null references public.coupons (id) on delete restrict,
  code            text        not null,
  discount_in_inr numeric     not null default 0,
  created_at      timestamptz not null default now()
);

create index if not exists idx_coupon_redemptions_coupon_id
  on public.coupon_redemptions (coupon_id);

alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;

alter table public.orders add column if not exists coupon_code text;
alter table public.orders add column if not exists discount_in_inr numeric not null default 0;
