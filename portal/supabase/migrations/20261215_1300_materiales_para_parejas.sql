-- Material de la biblioteca para las parejas, liberado por evento.
--
-- Nada llega a una pareja sin una liberación explícita para su evento. Una
-- pareja no lee `tr_documentos` ni `tr_archivos`: esas tablas llevan columnas
-- internas (ubicación en el disco, notas, marcas de lo sensible). Lee tres
-- vistas que solo traen lo que se le puede mostrar y que devuelven filas
-- únicamente de lo liberado al evento de su familia.
--
-- Lo que se libera:
--  - la ficha es para parejas y está vigente;
--  - no lleva datos personales, de pago, firmas, precios ni sorpresas.
-- Un disparador lo exige al liberar, y la función que decide qué ve la pareja
-- lo vuelve a comprobar al leer: si una ficha deja de cumplirlo, deja de verse
-- sin tener que borrar la liberación.
--
-- No toca datos. Corre entero o no corre, y se puede correr más de una vez.

begin;

-- ── 1. Liberaciones ─────────────────────────────────────────

create table if not exists public.tr_liberaciones (
  documento_id uuid not null references public.tr_documentos(id) on delete cascade,
  event_id     uuid not null references public.events(id) on delete cascade,
  liberado_at  timestamptz not null default now(),
  liberado_por uuid references public.profiles(id) on delete set null,
  primary key (documento_id, event_id)
);

create index if not exists tr_liberaciones_evento_idx on public.tr_liberaciones (event_id);

alter table public.tr_liberaciones enable row level security;
revoke all on public.tr_liberaciones from anon;

drop policy if exists "tr ve liberaciones" on public.tr_liberaciones;
create policy "tr ve liberaciones" on public.tr_liberaciones
  for select to authenticated
  using (public.tr_nivel() is not null);

drop policy if exists "tr direccion libera" on public.tr_liberaciones;
create policy "tr direccion libera" on public.tr_liberaciones
  for insert to authenticated
  with check (public.tr_nivel() = 'direccion');

drop policy if exists "tr direccion retira" on public.tr_liberaciones;
create policy "tr direccion retira" on public.tr_liberaciones
  for delete to authenticated
  using (public.tr_nivel() = 'direccion');

-- ── 2. Lo que se puede liberar ──────────────────────────────

create or replace function public.tr_es_liberable(p_documento uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.tr_documentos d
    where d.id = p_documento
      and d.audiencia = 'pareja'
      and d.estado = 'vigente'
      and not (d.sensible && array['datos_personales','datos_de_pago','firmas','precios','sorpresas'])
  )
$$;

revoke all on function public.tr_es_liberable(uuid) from public, anon;
grant execute on function public.tr_es_liberable(uuid) to authenticated;

create or replace function public.tr_exigir_liberable()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.tr_es_liberable(new.documento_id) then
    raise exception 'Solo se libera lo marcado para parejas, vigente y sin datos personales, de pago, firmas, precios ni sorpresas.';
  end if;
  return new;
end
$$;

drop trigger if exists tr_liberaciones_exigir_liberable on public.tr_liberaciones;
create trigger tr_liberaciones_exigir_liberable
  before insert on public.tr_liberaciones
  for each row execute function public.tr_exigir_liberable();

-- ── 3. Qué ve una pareja ────────────────────────────────────

create or replace function public.tr_pareja_puede_ver(p_documento uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.tr_es_liberable(p_documento)
    and exists (
      select 1
      from public.tr_liberaciones l
      join public.families f on f.event_id = l.event_id
      where l.documento_id = p_documento
        and (f.user_id1 = auth.uid() or f.user_id2 = auth.uid())
    )
$$;

revoke all on function public.tr_pareja_puede_ver(uuid) from public, anon;
grant execute on function public.tr_pareja_puede_ver(uuid) to authenticated;

-- Las vistas corren con los permisos de su dueño, así que leen las tablas sin
-- pasar por sus políticas: el filtro es la función de arriba, que usa
-- auth.uid(). Solo salen las columnas que la pareja puede ver.
create or replace view public.materiales_pareja
with (security_barrier = true) as
select d.id, d.slug, d.titulo, d.resumen, d.tipo, d.momento, d.forma, d.orden,
       (select max(l.liberado_at)
          from public.tr_liberaciones l
          join public.families f on f.event_id = l.event_id
         where l.documento_id = d.id
           and (f.user_id1 = auth.uid() or f.user_id2 = auth.uid())) as liberado_at
from public.tr_documentos d
where public.tr_pareja_puede_ver(d.id);

create or replace view public.materiales_pareja_archivos
with (security_barrier = true) as
select a.id, a.documento_id, a.nombre, a.mime, a.peso_bytes, a.version_etiqueta,
       a.es_pdf_oficial, a.de_pagina, a.created_at
from public.tr_archivos a
where public.tr_pareja_puede_ver(a.documento_id);

create or replace view public.materiales_pareja_secciones
with (security_barrier = true) as
select s.id, s.documento_id, s.orden, s.nivel, s.titulo, s.slug, s.color, s.cuerpo
from public.tr_secciones s
where public.tr_pareja_puede_ver(s.documento_id);

revoke all on public.materiales_pareja, public.materiales_pareja_archivos, public.materiales_pareja_secciones from anon, public;
grant select on public.materiales_pareja, public.materiales_pareja_archivos, public.materiales_pareja_secciones to authenticated;

commit;
