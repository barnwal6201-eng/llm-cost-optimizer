-- Shared daily LLM spend cap table and atomic reservation/settlement RPCs.
-- Run this script once in the Supabase SQL Editor for your project.

create table if not exists public.daily_llm_spend (
  day date primary key,
  reserved_usd numeric not null default 0,
  spent_usd numeric not null default 0
);

alter table public.daily_llm_spend enable row level security;

-- Atomically reserve p_amount for p_day only if (reserved_usd + spent_usd + p_amount) <= p_cap.
-- Returns true if the reservation succeeded, false if it would exceed p_cap.
create or replace function public.reserve_llm_budget(
  p_day date,
  p_amount numeric,
  p_cap numeric
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date;
begin
  if p_amount < 0 or p_cap <= 0 then
    return false;
  end if;

  insert into public.daily_llm_spend (day, reserved_usd, spent_usd)
  select p_day, p_amount, 0
  where p_amount <= p_cap
  on conflict (day) do update
    set reserved_usd = public.daily_llm_spend.reserved_usd + excluded.reserved_usd
    where public.daily_llm_spend.reserved_usd
        + public.daily_llm_spend.spent_usd
        + excluded.reserved_usd <= p_cap
  returning day into v_day;

  return v_day is not null;
end;
$$;

-- Replaces a prior reservation with the actual settled cost (never allowing negatives).
create or replace function public.settle_llm_budget(
  p_day date,
  p_reserved numeric,
  p_actual numeric
)
returns void
language sql
security definer
set search_path = public
as $$
  update public.daily_llm_spend
  set
    reserved_usd = greatest(0, reserved_usd - greatest(0, p_reserved)),
    spent_usd = greatest(0, spent_usd + greatest(0, p_actual))
  where day = p_day;
$$;
