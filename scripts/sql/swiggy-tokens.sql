-- RETIRED: tokens live in mcp_connections (mcp-registry.sql) and nothing reads
-- or writes this table. It stays, empty and closed to the browser, because
-- mcp-registry.sql still copies from it when re-run.
--
-- Swiggy MCP per-user OAuth tokens.
-- One row per user; updated on each (re)authorization. Idempotent — safe to re-run.
--
-- Token lifetime in v1 of Swiggy MCP is 5 days, no refresh tokens.
-- We store the raw access_token + expiry so the agent route can mint MCP
-- clients on demand and the UI can show a "reconnect in N days" banner.

create table if not exists public.swiggy_tokens (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  access_token text not null,
  token_type   text not null default 'Bearer',
  scope        text,
  expires_at   timestamptz not null,
  granted_at   timestamptz not null default now()
);

create index if not exists swiggy_tokens_expires_at_idx on public.swiggy_tokens (expires_at);

alter table public.swiggy_tokens enable row level security;

drop policy if exists "swiggy_tokens_select_own" on public.swiggy_tokens;
drop policy if exists "swiggy_tokens_delete_own" on public.swiggy_tokens;

-- Service role only.
revoke all on public.swiggy_tokens from anon, authenticated;

-- Old v1 tokens lasted 5 days.
delete from public.swiggy_tokens where expires_at < now();
