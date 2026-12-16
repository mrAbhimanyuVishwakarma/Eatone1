-- Sync Supabase schema with server/db.mjs and ensure RLS is enabled on all tables.

create table if not exists public.carts (
  user_id text primary key references public.users(id) on delete cascade,
  items text not null default '[]',
  updated_at text not null
);

create table if not exists public.password_resets (
  email text primary key,
  otp_hash text not null,
  expires_at text not null,
  attempts integer not null default 0,
  created_at text not null
);

alter table public.products
  add column if not exists variants text not null default '[]',
  add column if not exists badge text not null default '',
  add column if not exists pieces text not null default '',
  add column if not exists highlights text not null default '';

alter table public.orders
  add column if not exists coupon_code text not null default '',
  add column if not exists discount integer not null default 0,
  add column if not exists tracking_url text not null default '';

alter table public.carts enable row level security;
alter table public.password_resets enable row level security;
