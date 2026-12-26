-- 1) Dueño único: el panel ya no depende de la tabla admins. Solo la cuenta cuyo correo
--    (guardado como SHA-256) coincide y está confirmado.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.email_confirmed_at is not null
      and encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex') = '9f58cec22e1183936edfa9d5981e97957e0827cbd1aa1cd78bdbcbc8d93e181a');
$$;

-- 2) Apps de KRYPTON que usan "Iniciar sesión con KRYPTON".
create table public.id_clients (
  client_id text primary key,
  name text not null check (char_length(name) between 2 and 60),
  redirects text[] not null,
  secret_hash text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.id_clients enable row level security;
revoke all on public.id_clients from anon, authenticated;

create function public.admin_id_list()
returns table(client_id text, name text, redirects text[], confidential boolean, active boolean, created_at timestamptz)
language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  return query select c.client_id, c.name, c.redirects, c.secret_hash is not null, c.active, c.created_at
    from public.id_clients c order by c.created_at desc;
end $$;

-- El secreto se devuelve una sola vez; en la base queda solo su huella.
create function public.admin_id_create(p_name text, p_redirects text[], p_confidential boolean)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_id text := 'kr_' || replace(gen_random_uuid()::text, '-', '');
  v_secret text;
  r text;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if coalesce(cardinality(p_redirects), 0) not between 1 and 5 then raise exception 'Indica de 1 a 5 direcciones de retorno'; end if;
  foreach r in array p_redirects loop
    -- https para webs; esquema propio con punto (com.krypton.juego://) para apps
    if r is null or r !~ '^(https://[^\s#]+|[a-z][a-z0-9-]*(\.[a-z0-9_-]+)+://[^\s#]*)$' then
      raise exception 'Dirección de retorno no válida';
    end if;
  end loop;
  if p_confidential then
    v_secret := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  end if;
  insert into public.id_clients(client_id, name, redirects, secret_hash)
  values (v_id, trim(p_name), p_redirects,
    case when v_secret is null then null else encode(sha256(convert_to(v_secret, 'UTF8')), 'hex') end);
  return jsonb_build_object('client_id', v_id, 'client_secret', v_secret);
end $$;

create function public.admin_id_set_active(p_client_id text, p_active boolean)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  update public.id_clients set active = p_active where client_id = p_client_id;
end $$;

-- Lo que el servidor de login necesita. La huella del secreto nunca sale de la base.
create function public.id_client(p_client_id text) returns jsonb
language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('id', client_id, 'name', name, 'redirects', redirects, 'confidential', secret_hash is not null)
  from public.id_clients where client_id = p_client_id and active;
$$;

create function public.id_client_check(p_client_id text, p_secret text) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.id_clients where client_id = p_client_id and active
    and secret_hash = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'));
$$;

revoke execute on function public.admin_id_list(), public.admin_id_create(text, text[], boolean),
  public.admin_id_set_active(text, boolean) from public, anon;
grant execute on function public.admin_id_list(), public.admin_id_create(text, text[], boolean),
  public.admin_id_set_active(text, boolean) to authenticated;
revoke execute on function public.id_client(text), public.id_client_check(text, text) from public;
grant execute on function public.id_client(text), public.id_client_check(text, text) to anon, authenticated;
