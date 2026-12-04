-- ============================================================
-- Migration: Sitewide Promotions, Banners & Coupons
-- Description: Persists site settings (promotions/banners), coupons,
--              and coupon/sitewide discount tracking on orders.
-- ============================================================

create table if not exists public.site_settings (
  id         text        primary key default 'default',
  settings   jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'site_settings' and policyname = 'Public can read site_settings'
  ) then
    create policy "Public can read site_settings"
      on public.site_settings for select to anon using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'site_settings' and policyname = 'Authenticated users can manage site_settings'
  ) then
    create policy "Authenticated users can manage site_settings"
      on public.site_settings for all to authenticated using (true) with check (true);
  end if;
end $$;

create table if not exists public.coupons (
  id                   text        primary key,
  code                 text        not null unique,
  title                text        not null default '',
  description          text,
  discount_type        text        not null default 'PERCENTAGE',
  discount_value       numeric     not null default 0,
  max_discount_in_inr  numeric,
  min_order_in_inr     numeric,
  applies_to           text        not null default 'all',
  category_slug        text,
  usage_limit          integer,
  used_count           integer     not null default 0,
  starts_at            timestamptz,
  expires_at           timestamptz,
  is_active            boolean     not null default true,
  show_on_storefront   boolean     not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

alter table public.coupons enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'coupons' and policyname = 'Authenticated users can manage coupons'
  ) then
    create policy "Authenticated users can manage coupons"
      on public.coupons for all to authenticated using (true) with check (true);
  end if;
end $$;

create index if not exists idx_coupons_code on public.coupons (code);

alter table public.orders
  add column if not exists coupon_code text,
  add column if not exists coupon_discount_in_inr numeric default 0,
  add column if not exists sitewide_discount_in_inr numeric default 0;
