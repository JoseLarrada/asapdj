-- ============================================================================
-- ASAP DJ S.A.S. - Esquema de Base de Datos y Storage en Supabase (Fase 2)
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Tabla principal de cotizaciones
create table if not exists public.asap_cotizaciones (
    id uuid primary key default gen_random_uuid(),
    cotiz text unique not null,
    cliente text,
    fecha text,
    producto text,
    total_usd text,
    total_cop text,
    vista text not null default 'principal',
    spec text,
    descripcion_producto text,
    payload jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_asap_cotizaciones_updated_at
    on public.asap_cotizaciones (updated_at desc);

-- 2. Trigger para actualizar updated_at automáticamente
create or replace function public.set_updated_at()
returns trigger as $$
begin
    new.updated_at = now();
    return new;
end;
$$ language plpgsql;

drop trigger if exists trg_asap_cotizaciones_updated_at on public.asap_cotizaciones;
create trigger trg_asap_cotizaciones_updated_at
    before update on public.asap_cotizaciones
    for each row
    execute function public.set_updated_at();

-- 3. Row Level Security (RLS)
alter table public.asap_cotizaciones enable row level security;

drop policy if exists "Permitir acceso anonimo cotizaciones" on public.asap_cotizaciones;
create policy "Permitir acceso anonimo cotizaciones"
    on public.asap_cotizaciones
    for all
    to anon, authenticated
    using (true)
    with check (true);

-- 4. Bucket de Storage para imágenes de productos y muestras
insert into storage.buckets (id, name, public)
values ('cotizaciones-imagenes', 'cotizaciones-imagenes', true)
on conflict (id) do update set public = true;

-- Políticas de Storage para el bucket cotizaciones-imagenes
drop policy if exists "Lectura publica cotizaciones-imagenes" on storage.objects;
create policy "Lectura publica cotizaciones-imagenes"
    on storage.objects
    for select
    to anon, authenticated
    using (bucket_id = 'cotizaciones-imagenes');

drop policy if exists "Subida cotizaciones-imagenes" on storage.objects;
create policy "Subida cotizaciones-imagenes"
    on storage.objects
    for insert
    to anon, authenticated
    with check (bucket_id = 'cotizaciones-imagenes');

drop policy if exists "Actualizacion cotizaciones-imagenes" on storage.objects;
create policy "Actualizacion cotizaciones-imagenes"
    on storage.objects
    for update
    to anon, authenticated
    using (bucket_id = 'cotizaciones-imagenes')
    with check (bucket_id = 'cotizaciones-imagenes');

drop policy if exists "Eliminacion cotizaciones-imagenes" on storage.objects;
create policy "Eliminacion cotizaciones-imagenes"
    on storage.objects
    for delete
    to anon, authenticated
    using (bucket_id = 'cotizaciones-imagenes');
