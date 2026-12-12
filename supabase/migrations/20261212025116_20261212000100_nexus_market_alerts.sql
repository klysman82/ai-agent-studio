-- Immutable, private history for NEXUS-native technical alert events.
-- Alert events are calculated from closed candles; no broker execution is performed.

create table if not exists public.nexus_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null check (symbol ~ '^[A-Z0-9._-]{3,24}$'),
  timeframe text not null check (timeframe in ('M1','M5','M15','H1','H4','D1')),
  candle_time timestamptz not null,
  detected_at timestamptz not null,
  kind text not null check (kind in ('ema20_cross_up','ema20_cross_down','rsi_overbought','rsi_oversold')),
  direction text not null check (direction in ('bullish','bearish')),
  title text not null check (length(title) between 1 and 120),
  rationale text not null check (length(rationale) between 1 and 1000),
  close numeric not null check (close > 0),
  indicator_value numeric not null check (indicator_value >= 0),
  provider text not null check (provider = 'biquote-indicative'),
  quality text not null check (quality = 'unknown'),
  disclaimer text not null check (length(disclaimer) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (user_id, symbol, timeframe, candle_time, kind)
);

create index if not exists nexus_alerts_user_detected
  on public.nexus_alerts (user_id, detected_at desc);

alter table public.nexus_alerts enable row level security;

create policy nexus_alerts_owner_select
  on public.nexus_alerts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy nexus_alerts_owner_insert
  on public.nexus_alerts for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Browser clients may read and create their own alerts, but cannot rewrite history.
grant select, insert on public.nexus_alerts to authenticated;
grant select, insert, update, delete on public.nexus_alerts to service_role;
