-- Payment plans. Stripe is the source of truth; these rows are a server-written mirror.
-- No card details and no care information are ever stored here.
create table if not exists public.billing_customers (
  user_id uuid not null references auth.users(id) on delete cascade,
  livemode boolean not null,
  stripe_customer_id text not null unique,
  created_at timestamptz not null default now(),
  primary key (user_id, livemode)
);

create table if not exists public.billing_subscriptions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  livemode boolean not null,
  status text not null,
  price_id text not null,
  plan_name text not null default '',
  amount integer,
  currency text not null default 'usd',
  billing_interval text,
  interval_count integer not null default 1,
  current_period_end timestamptz,
  ends_at timestamptz,
  started_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index if not exists billing_subscriptions_user_idx
  on public.billing_subscriptions(user_id, livemode);

create table if not exists public.billing_purchases (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  livemode boolean not null,
  status text not null check (status in ('paid','refunded')),
  price_id text not null,
  plan_name text not null default '',
  amount integer not null default 0,
  currency text not null default 'usd',
  purchased_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index if not exists billing_purchases_user_idx
  on public.billing_purchases(user_id, livemode);

alter table public.billing_customers enable row level security;
alter table public.billing_subscriptions enable row level security;
alter table public.billing_purchases enable row level security;

-- Only the billing functions touch these tables. The app reads its own plan through them.
revoke all on public.billing_customers, public.billing_subscriptions, public.billing_purchases
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.billing_customers, public.billing_subscriptions, public.billing_purchases
  to service_role;

comment on table public.billing_customers is 'Links an account to its Stripe customer, separately for test and live mode. Server only.';
comment on table public.billing_subscriptions is 'Server-written mirror of Stripe subscriptions. Server only.';
comment on table public.billing_purchases is 'Server-written mirror of one-time Stripe plan purchases. Server only.';
