-- Registro de accesos a productos y resumen de personas para KRYPTON Developer (sin contenido de mensajes).
create table public.id_logins (
  id bigint generated always as identity primary key,
  client_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index id_logins_user_idx on public.id_logins (user_id, created_at desc);
alter table public.id_logins enable row level security;
revoke all on public.id_logins from anon, authenticated;

create function public.id_log_login(p_client_id text) returns void
language sql security definer set search_path to '' as $$
  insert into public.id_logins (client_id, user_id)
  select p_client_id, auth.uid()
  where auth.uid() is not null and char_length(p_client_id) <= 100
    and not exists (select 1 from public.id_logins where user_id = auth.uid()
      and client_id = p_client_id and created_at > now() - interval '1 minute');
$$;

create function public.admin_people() returns jsonb
language plpgsql security definer set search_path to '' as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'total', (select count(*) from auth.users),
      'new7', (select count(*) from auth.users where created_at > now() - interval '7 days'),
      'active7', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days')),
    'people', coalesce((select jsonb_agg(p) from (
      select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name') as name,
        u.created_at, u.last_sign_in_at,
        coalesce((select s.plan from public.subscriptions s where s.user_id = u.id), 'free') as plan,
        (select count(*) from public.conversations c where c.user_id = u.id) as chats,
        (select count(*) from public.messages m where m.user_id = u.id and m.role = 'user') as messages,
        coalesce((select jsonb_object_agg(k.kind, k.n) from (
          select e.kind, count(*) as n from public.usage_events e where e.user_id = u.id group by e.kind) k), '{}') as usage,
        coalesce((select jsonb_agg(a) from (
          select coalesce(c.name, l.client_id) as app, count(*) as times, max(l.created_at) as last
          from public.id_logins l left join public.id_clients c on c.client_id = l.client_id
          where l.user_id = u.id group by 1 order by 3 desc) a), '[]') as apps
      from auth.users u order by u.created_at desc limit 500) p), '[]')
  ) into r;
  return r;
end $$;

revoke execute on function public.id_log_login(text), public.admin_people() from public, anon;
grant execute on function public.id_log_login(text), public.admin_people() to authenticated;
