-- Panel de KRYPTON Developer: solo productos y quienes entran con "Iniciar sesión con KRYPTON". Solo lectura, solo la cuenta dueña.
create function public.admin_dev_panel() returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare r jsonb;
  today date := (now() at time zone 'America/Caracas')::date;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select jsonb_build_object(
    'apps', coalesce((select jsonb_agg(a) from (
      select c.client_id, c.name, c.redirects, c.secret_hash is not null as confidential, c.active, c.created_at,
        (select count(*) from public.id_logins l where l.client_id = c.client_id) as total,
        (select count(*) from public.id_logins l where l.client_id = c.client_id and l.created_at > now() - interval '7 days') as week,
        (select max(l.created_at) from public.id_logins l where l.client_id = c.client_id) as last
      from public.id_clients c order by c.created_at) a), '[]'),
    'series', (select jsonb_agg(jsonb_build_object('day', d::date, 'n',
        (select count(*) from public.id_logins l where (l.created_at at time zone 'America/Caracas')::date = d::date)) order by d)
      from generate_series(today - 13, today, interval '1 day') d),
    'today', (select count(*) from public.id_logins l where (l.created_at at time zone 'America/Caracas')::date = today),
    'week', (select count(*) from public.id_logins where created_at > now() - interval '7 days'),
    'people', (select count(distinct user_id) from public.id_logins),
    'recent', coalesce((select jsonb_agg(x) from (
      select u.email, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name') as name,
        coalesce(c.name, l.client_id) as app, count(*) as times, max(l.created_at) as last
      from public.id_logins l
      join auth.users u on u.id = l.user_id
      left join public.id_clients c on c.client_id = l.client_id
      group by u.id, u.email, 2, 3 order by max(l.created_at) desc limit 100) x), '[]')
  ) into r;
  return r;
end $$;

revoke execute on function public.admin_dev_panel() from public, anon;
grant execute on function public.admin_dev_panel() to authenticated;
