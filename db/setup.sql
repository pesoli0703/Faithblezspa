-- Run in the SQL editor of the Supabase project authorized for this site.
-- All direct access is denied to browsers. The Vercel server uses the service role.
create table if not exists public.spa_chat_leads (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null, phone text, email text, enquiry text not null,
  consent boolean not null check (consent),
  check (phone is not null or email is not null)
);
alter table public.spa_chat_leads enable row level security;
revoke all on public.spa_chat_leads from anon, authenticated;
grant insert on public.spa_chat_leads to service_role;
grant usage, select on sequence public.spa_chat_leads_id_seq to service_role;

create table if not exists public.spa_chat_rate_limits (
  key text not null, action text not null, window_start timestamptz not null,
  requests integer not null, primary key (key, action)
);
alter table public.spa_chat_rate_limits enable row level security;
revoke all on public.spa_chat_rate_limits from anon, authenticated;

create or replace function public.spa_chat_allow_request(p_key text, p_action text)
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer; max_requests integer;
begin
  if p_action not in ('chat', 'lead') or p_key !~ '^[0-9a-f]{64}$' then return false; end if;
  max_requests := case when p_action = 'chat' then 20 else 3 end;
  insert into spa_chat_rate_limits as r (key, action, window_start, requests)
    values (p_key, p_action, now(), 1)
    on conflict (key, action) do update set
      requests = case when r.window_start < now() - interval '1 hour' then 1 else r.requests + 1 end,
      window_start = case when r.window_start < now() - interval '1 hour' then now() else r.window_start end
    returning requests into n;
  if random() < 0.01 then delete from spa_chat_rate_limits where window_start < now() - interval '1 day'; end if;
  return n <= max_requests;
end $$;
revoke all on function public.spa_chat_allow_request(text, text) from public, anon, authenticated;
grant execute on function public.spa_chat_allow_request(text, text) to service_role;
