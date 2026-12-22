-- Cola de publicaciones de OfertasOnline (Facebook e Instagram, con OK previo).
-- Se pega UNA vez en Supabase (proyecto de SocialBot Pro) > SQL Editor > Run. Gratis.
-- Antes: la cuenta lili.kos28@gmail.com tiene que existir en Authentication > Users.

create table if not exists public.admins_redes (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins_redes enable row level security; -- sin políticas: nadie la lee ni la cambia desde la web

-- Se autoriza a la CUENTA que existe hoy, no a cualquiera que diga tener ese correo.
insert into public.admins_redes (user_id)
  select id from auth.users where email = 'lili.kos28@gmail.com' and email_confirmed_at is not null
  on conflict do nothing;

create or replace function public.es_admin_redes() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.admins_redes where user_id = auth.uid()) $$;
revoke all on function public.es_admin_redes() from public, anon;
grant execute on function public.es_admin_redes() to authenticated;

create table if not exists public.cola_ofertasonline (
  id uuid primary key default gen_random_uuid(),
  titulo text not null default '',
  estado text not null default 'pendiente'
    check (estado in ('pendiente','publicando','publicada','descartada','error','revisar')),
  imagen_url text not null,
  texto_fb text not null default '',
  texto_ig text not null default '' check (char_length(texto_ig) <= 2200),
  fb_post_id text,
  ig_media_id text,
  detalle text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.cola_ofertasonline enable row level security;
drop policy if exists cola_oo_admin on public.cola_ofertasonline;
create policy cola_oo_admin on public.cola_ofertasonline for all to authenticated
  using (public.es_admin_redes()) with check (public.es_admin_redes());
grant select, insert, update, delete on public.cola_ofertasonline to authenticated;

-- Imágenes: públicas para leer (Meta las tiene que poder bajar); solo la administradora sube.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('redes-ofertasonline', 'redes-ofertasonline', true, 8000000, array['image/jpeg'])
  on conflict (id) do nothing;
drop policy if exists redes_oo_sube on storage.objects;
create policy redes_oo_sube on storage.objects for insert to authenticated
  with check (bucket_id = 'redes-ofertasonline' and public.es_admin_redes());

-- Control: tiene que decir 1. Si dice 0, falta crear o confirmar la cuenta; después corré esto de nuevo.
select count(*) as administradoras from public.admins_redes;
