-- Reports users send about AI answers (app/api/ai-report).
-- Idempotent — safe to re-run. Additive only. Run BEFORE the code goes live:
-- until the table exists, the Report button answers "couldn't send".
--
-- Server only: the browser can neither read nor write it. To read reports:
--   select created_at, source, reason, note, content
--     from public.ai_reports order by created_at desc;

create table if not exists public.ai_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  source      text not null check (source in ('chat','bo','coach','diet_chart','meal_photo')),
  reason      text not null check (reason in ('offensive','unsafe','wrong','other')),
  note        text check (char_length(note) <= 500),
  content     text not null check (char_length(content) <= 8000),
  created_at  timestamptz not null default now()
);

create index if not exists ai_reports_user_idx on public.ai_reports (user_id, created_at desc);

alter table public.ai_reports enable row level security;
revoke all on public.ai_reports from anon, authenticated;
grant all on public.ai_reports to service_role;
