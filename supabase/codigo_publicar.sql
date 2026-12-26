-- Código de 8 números para publicar desde el armador, con dispositivos recordados.
-- Se corre UNA vez en Supabase (el mismo proyecto de la cola) > SQL Editor > Run, después de cola_ofertasonline.sql.
-- El código NO va acá: Lili lo escribe en publicar.html. Se guarda solo su hash (bcrypt) y nadie lo puede leer desde la web.
-- Se puede correr de nuevo sin perder el código ni los dispositivos.
begin;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.codigo_publicar (
  id int primary key default 1 check (id = 1),
  hash text not null,
  fallos int not null default 0,
  bloqueado_hasta timestamptz,
  cambiado timestamptz not null default now()
);
create table if not exists public.dispositivos_publicar (
  token_hash text primary key, -- solo el hash: la llave completa queda en el dispositivo
  creado timestamptz not null default now(),
  usado timestamptz not null default now()
);
-- Sin políticas ni permisos: desde la web solo se llega por las funciones de abajo.
alter table public.codigo_publicar enable row level security;
alter table public.dispositivos_publicar enable row level security;
revoke all on public.codigo_publicar, public.dispositivos_publicar from public, anon, authenticated;

-- Poner o cambiar el código. Solo la administradora con su cuenta abierta. Olvida todos los dispositivos.
create or replace function public.codigo_definir(p_codigo text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_admin_redes() then return jsonb_build_object('error', 'Solo la administradora'); end if;
  if p_codigo is null or p_codigo !~ '^[0-9]{8}$' then return jsonb_build_object('error', 'El código tiene que ser de 8 números'); end if;
  if p_codigo ~ '^(.)\1{7}$' or '01234567890123456789' like '%' || p_codigo || '%' or '98765432109876543210' like '%' || p_codigo || '%'
    then return jsonb_build_object('error', 'Ese código es muy fácil de adivinar. Elegí otro'); end if;
  insert into public.codigo_publicar as c (id, hash) values (1, extensions.crypt(p_codigo, extensions.gen_salt('bf', 11)))
    on conflict (id) do update set hash = excluded.hash, fallos = 0, bloqueado_hasta = null, cambiado = now();
  delete from public.dispositivos_publicar where true;
  return jsonb_build_object('ok', true);
end $$;

-- Para el panel: si hay código y cuántos dispositivos están recordados. Nunca devuelve el código ni su hash.
create or replace function public.codigo_estado() returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_admin_redes() then return jsonb_build_object('error', 'Solo la administradora'); end if;
  return jsonb_build_object('ok', true, 'puesto', exists (select 1 from public.codigo_publicar),
    'dispositivos', (select count(*) from public.dispositivos_publicar where usado > now() - interval '90 days'));
end $$;

-- Verifica el código. Cada 5 intentos fallidos se bloquea: 15 minutos, después 30, 60... hasta 24 horas.
-- Devuelve los errores como texto (no como excepción) para que el conteo de intentos no se deshaga.
create or replace function public.codigo_entrar(p_codigo text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare c public.codigo_publicar; llave text; n int;
begin
  select * into c from public.codigo_publicar where id = 1 for update; -- de a un intento por vez
  if not found then return jsonb_build_object('error', 'Todavía no hay un código. Ponelo en el panel', 'sin_codigo', true); end if;
  if c.bloqueado_hasta > now() then
    return jsonb_build_object('error', 'Demasiados intentos. Probá de nuevo en ' || ceil(extract(epoch from c.bloqueado_hasta - now()) / 60)::int || ' minutos', 'bloqueado', true);
  end if;
  if p_codigo is null or p_codigo !~ '^[0-9]{8}$' or extensions.crypt(p_codigo, c.hash) <> c.hash then
    n := c.fallos + 1;
    update public.codigo_publicar set fallos = n,
      bloqueado_hasta = case when n % 5 = 0 then now() + least(interval '24 hours', interval '15 minutes' * power(2, least(n / 5 - 1, 10))) end where id = 1;
    if n % 5 = 0 then return jsonb_build_object('error', 'Código incorrecto. Se bloqueó un rato por seguridad', 'bloqueado', true); end if;
    return jsonb_build_object('error', 'Código incorrecto. Intentos que quedan: ' || (5 - n % 5));
  end if;
  update public.codigo_publicar set fallos = 0, bloqueado_hasta = null where id = 1;
  delete from public.dispositivos_publicar where usado < now() - interval '90 days';
  llave := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.dispositivos_publicar (token_hash) values (encode(extensions.digest(llave, 'sha256'), 'hex'));
  return jsonb_build_object('ok', true, 'llave', llave);
end $$;

-- ¿Es un dispositivo recordado? Se olvida solo si pasa 90 días sin usarse.
create or replace function public.dispositivo_valido(p_llave text) returns boolean
  language plpgsql security definer set search_path = '' as $$
begin
  update public.dispositivos_publicar set usado = now()
    where token_hash = encode(extensions.digest(coalesce(p_llave, ''), 'sha256'), 'hex') and usado > now() - interval '90 days';
  return found;
end $$;

-- Lo que un dispositivo recordado puede hacer en la cola: anotar una imagen del armador y cambiarle el estado.
create or replace function public.dispositivo_anotar(p_llave text, p_titulo text, p_imagen text, p_fb text, p_ig text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare nuevo uuid;
begin
  if not public.dispositivo_valido(p_llave) then return jsonb_build_object('error', 'Poné tu código', 'codigo', true); end if;
  if p_imagen is null or p_imagen !~ '/redes-ofertasonline/armador/(post|historia)-(fi|f|i)/[0-9a-f-]{36}\.jpg$' then return jsonb_build_object('error', 'La imagen no es válida'); end if;
  if char_length(coalesce(p_ig, '')) > 2200 then return jsonb_build_object('error', 'El texto de Instagram es muy largo'); end if;
  insert into public.cola_ofertasonline (titulo, imagen_url, texto_fb, texto_ig)
    values (left(coalesce(p_titulo, ''), 80), p_imagen, coalesce(p_fb, ''), coalesce(p_ig, '')) returning id into nuevo;
  return jsonb_build_object('ok', true, 'id', nuevo);
end $$;

create or replace function public.dispositivo_cambiar(p_llave text, p_id uuid, p_desde text[], p_cambios jsonb) returns setof public.cola_ofertasonline
  language plpgsql security definer set search_path = '' as $$
begin
  if not public.dispositivo_valido(p_llave) then return; end if;
  return query update public.cola_ofertasonline q set
      estado = coalesce(p_cambios->>'estado', q.estado),
      detalle = case when p_cambios ? 'detalle' then p_cambios->>'detalle' else q.detalle end,
      fb_post_id = case when p_cambios ? 'fb_post_id' then p_cambios->>'fb_post_id' else q.fb_post_id end,
      ig_media_id = case when p_cambios ? 'ig_media_id' then p_cambios->>'ig_media_id' else q.ig_media_id end,
      updated_at = case when p_cambios = '{}'::jsonb then q.updated_at else now() end
    where q.id = p_id and q.imagen_url like '%/redes-ofertasonline/armador/%' and (p_desde is null or q.estado = any (p_desde))
    returning q.*;
end $$;

-- Imagen: sin cuenta abierta solo se puede subir la que un dispositivo recordado acaba de anotar, una vez y con ese nombre.
create or replace function public.subida_anotada(p_nombre text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select p_nombre ~ '^armador/(post|historia)-(fi|f|i)/[0-9a-f-]{36}\.jpg$' and exists (select 1 from public.cola_ofertasonline
    where imagen_url = 'https://masizjjfngudxlpwyotj.supabase.co/storage/v1/object/public/redes-ofertasonline/' || p_nombre
      and estado = 'pendiente' and created_at > now() - interval '10 minutes') $$;
drop policy if exists redes_oo_sube_dispositivo on storage.objects;
create policy redes_oo_sube_dispositivo on storage.objects for insert to anon
  with check (bucket_id = 'redes-ofertasonline' and public.subida_anotada(name));

revoke all on function public.codigo_definir(text), public.codigo_estado(), public.codigo_entrar(text), public.dispositivo_valido(text),
  public.dispositivo_anotar(text, text, text, text, text), public.dispositivo_cambiar(text, uuid, text[], jsonb), public.subida_anotada(text) from public, anon, authenticated;
grant execute on function public.codigo_definir(text), public.codigo_estado() to authenticated;
grant execute on function public.codigo_entrar(text), public.dispositivo_valido(text), public.dispositivo_anotar(text, text, text, text, text),
  public.dispositivo_cambiar(text, uuid, text[], jsonb), public.subida_anotada(text) to anon;
commit;

-- Control: tiene que decir "listo".
select case when count(*) = 7 then 'listo' else 'falta algo' end as codigo_para_publicar from pg_proc
  where pronamespace = 'public'::regnamespace and proname in ('codigo_definir', 'codigo_estado', 'codigo_entrar', 'dispositivo_valido', 'dispositivo_anotar', 'dispositivo_cambiar', 'subida_anotada');
