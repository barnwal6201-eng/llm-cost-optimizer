-- Leads and shareable reports tables for LLM Cost Optimizer.
-- Run this script in the Supabase SQL Editor.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  created_at timestamptz not null default now(),
  source text,
  report_id text
);

create unique index if not exists leads_email_lower_idx
  on public.leads (lower(email));

create table if not exists public.reports (
  id text primary key,
  created_at timestamptz not null default now(),
  payload jsonb not null
);

-- Enable RLS on both tables with NO public policies.
-- Only the server-side SUPABASE_SERVICE_ROLE_KEY may access these tables.
alter table public.leads enable row level security;
alter table public.reports enable row level security;
