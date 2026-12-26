-- Video en el botón Publicar: el depósito acepta también MP4 de hasta 50 MB (el tope del plan gratis).
-- Se corre UNA vez en Supabase > SQL Editor > Run, después de codigo_publicar.sql. Se puede correr de nuevo. No borra nada.
begin;
update storage.buckets set file_size_limit = 50000000, allowed_mime_types = array['image/jpeg', 'video/mp4'] where id = 'redes-ofertasonline';

-- Nombres válidos: publicación = imagen, Reel = video, historia = cualquiera de los dos.
create or replace function public.ruta_armador(p_nombre text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_nombre ~ '^armador/((post|historia)-(fi|f|i)/[0-9a-f-]{36}\.jpg|(reel|historia)-(fi|f|i)/[0-9a-f-]{36}\.mp4)$', false) $$;

create or replace function public.dispositivo_anotar(p_llave text, p_titulo text, p_imagen text, p_fb text, p_ig text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare nuevo uuid;
begin
  if not public.dispositivo_valido(p_llave) then return jsonb_build_object('error', 'Poné tu código', 'codigo', true); end if;
  if not public.ruta_armador(split_part(p_imagen, '/redes-ofertasonline/', 2)) then return jsonb_build_object('error', 'El archivo no es válido'); end if;
  if char_length(coalesce(p_ig, '')) > 2200 then return jsonb_build_object('error', 'El texto de Instagram es muy largo'); end if;
  insert into public.cola_ofertasonline (titulo, imagen_url, texto_fb, texto_ig)
    values (left(coalesce(p_titulo, ''), 80), p_imagen, coalesce(p_fb, ''), coalesce(p_ig, '')) returning id into nuevo;
  return jsonb_build_object('ok', true, 'id', nuevo);
end $$;

create or replace function public.subida_anotada(p_nombre text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select public.ruta_armador(p_nombre) and exists (select 1 from public.cola_ofertasonline
    where imagen_url = 'https://masizjjfngudxlpwyotj.supabase.co/storage/v1/object/public/redes-ofertasonline/' || p_nombre
      and estado = 'pendiente' and created_at > now() - interval '10 minutes') $$;

-- Un video ya publicado o descartado no hace falta: se puede sacar para no llenar el espacio gratis (1 GB). Las imágenes quedan.
create or replace function public.video_terminado(p_nombre text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select p_nombre like '%.mp4' and public.ruta_armador(p_nombre) and exists (select 1 from public.cola_ofertasonline
    where imagen_url = 'https://masizjjfngudxlpwyotj.supabase.co/storage/v1/object/public/redes-ofertasonline/' || p_nombre
      and estado in ('publicada', 'descartada')) $$;
drop policy if exists redes_oo_ve_terminado on storage.objects;
create policy redes_oo_ve_terminado on storage.objects for select to anon, authenticated
  using (bucket_id = 'redes-ofertasonline' and public.video_terminado(name));
drop policy if exists redes_oo_saca_terminado on storage.objects;
create policy redes_oo_saca_terminado on storage.objects for delete to anon, authenticated
  using (bucket_id = 'redes-ofertasonline' and public.video_terminado(name));

revoke all on function public.ruta_armador(text), public.video_terminado(text) from public, anon, authenticated;
grant execute on function public.video_terminado(text) to anon, authenticated;
commit;

-- Control: tiene que decir "listo".
select case when file_size_limit = 50000000 and 'video/mp4' = any (allowed_mime_types)
  and (select count(*) from pg_policies where schemaname = 'storage' and policyname in ('redes_oo_ve_terminado', 'redes_oo_saca_terminado')) = 2
  then 'listo' else 'falta algo' end as video_para_publicar from storage.buckets where id = 'redes-ofertasonline';
