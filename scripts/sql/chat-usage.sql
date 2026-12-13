-- Chat quota: usage table.
-- Idempotent — safe to re-run.
--
-- Companion to photo-usage.sql.

-- ─── usage table ──────────────────────────────────────────────────────────

create table if not exists public.usage (
  user_id    uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default current_date,
  count      int  not null default 0,
  primary key (user_id, usage_date)
);

alter table public.usage enable row level security;

drop policy if exists "Users can read own usage" on public.usage;
create policy "Users can read own usage"
  on public.usage for select
  using (auth.uid() = user_id);

-- Writes go through the service-role client only; no insert/update/delete
-- policies for anon/authenticated.

-- ─── check_and_increment_usage RPC ─────────────────────────────────────────
-- Defined only in scripts/sql/admin-console.sql. Run that file after this one.
