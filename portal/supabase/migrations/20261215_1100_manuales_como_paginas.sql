-- ============================================================
-- MANUALES COMO PAGINAS, fase 2
-- Un manual deja de ser un archivo y pasa a ser una pagina que se lee, se
-- busca, se corrige y se imprime en el portal. Cada manual es una ficha de la
-- biblioteca (forma = 'pagina') con sus secciones debajo.
--
-- Depende de 20261215_0900_biblioteca_trascendencia.sql (tr_documentos,
-- tr_archivos, tr_nivel, tr_tocar).
--
-- ESTE ARCHIVO NO LLEVA CONTENIDO: solo estructura y permisos. El repositorio
-- es publico. El texto de los manuales se carga desde fuera del repositorio.
-- ============================================================

-- ── 1. Secciones ────────────────────────────────────────────
-- Una seccion es un titulo de nivel 1 (una parte) o de nivel 2 (un capitulo) y
-- el texto que le sigue. El texto se guarda en un formato simple y legible
-- (ver lib/manuales/marcado.ts), no en HTML: se puede corregir a mano, se
-- compara linea por linea entre versiones y no arrastra estilos viejos.

create table if not exists public.tr_secciones (
  id            uuid primary key default gen_random_uuid(),
  documento_id  uuid not null references public.tr_documentos(id) on delete cascade,
  orden         integer not null,
  nivel         smallint not null check (nivel between 1 and 2),
  titulo        text not null check (length(btrim(titulo)) > 0),
  slug          text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- El color que Patricia le dio a cada tema. Es un dato, no un token del
  -- sistema: se guarda sin la almohadilla y la pantalla lo usa solo como punto.
  color         text check (color is null or color ~ '^[0-9A-Fa-f]{6}$'),
  cuerpo        text not null default '' check (length(cuerpo) <= 200000),
  updated_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (documento_id, slug)
);

create index if not exists tr_secciones_documento_idx on public.tr_secciones (documento_id, orden);

-- ── 2. Historial ────────────────────────────────────────────
-- Cada vez que se cambia el titulo o el texto de una seccion, lo que habia
-- antes se guarda aqui. Lo escribe un disparador, no la aplicacion: nadie
-- puede editar una seccion sin dejar la version anterior, ni borrar el
-- historial por la API.

create table if not exists public.tr_secciones_historial (
  id          uuid primary key default gen_random_uuid(),
  seccion_id  uuid not null references public.tr_secciones(id) on delete cascade,
  titulo      text not null,
  cuerpo      text not null,
  -- Quien hizo el cambio que reemplazo esta version, y cuando.
  editado_por uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists tr_secciones_historial_idx on public.tr_secciones_historial (seccion_id, created_at desc);

create or replace function public.tr_secciones_guardar_historial()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.cuerpo is distinct from new.cuerpo or old.titulo is distinct from new.titulo then
    insert into public.tr_secciones_historial (seccion_id, titulo, cuerpo, editado_por)
    values (old.id, old.titulo, old.cuerpo, coalesce(auth.uid(), new.updated_by));
    new.updated_by := coalesce(auth.uid(), new.updated_by);
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.tr_secciones_guardar_historial() from public, anon, authenticated;

drop trigger if exists tr_secciones_historial_trg on public.tr_secciones;
create trigger tr_secciones_historial_trg before update on public.tr_secciones
  for each row execute function public.tr_secciones_guardar_historial();

-- ── 3. Imagenes de una pagina ───────────────────────────────
-- Las imagenes de un manual viven en el mismo almacen privado, como archivos
-- de su ficha, marcados para que no salgan en la lista de archivos.

alter table public.tr_archivos
  add column if not exists de_pagina boolean not null default false;

-- ── 4. Permisos ─────────────────────────────────────────────
-- Leer: quien puede ver la ficha ve sus secciones (la subconsulta lee
-- tr_documentos como quien pregunta, o sea ya filtrada por sus politicas).
-- Escribir: solo Direccion. El equipo lee el manual, no lo corrige.
-- Las politicas califican TODAS las columnas con el nombre de su tabla.

alter table public.tr_secciones           enable row level security;
alter table public.tr_secciones_historial enable row level security;

revoke all on public.tr_secciones, public.tr_secciones_historial from anon;

drop policy if exists "tr ve secciones" on public.tr_secciones;
create policy "tr ve secciones" on public.tr_secciones
  for select to authenticated
  using (
    exists (select 1 from public.tr_documentos d where d.id = tr_secciones.documento_id)
  );

drop policy if exists "tr crea secciones" on public.tr_secciones;
create policy "tr crea secciones" on public.tr_secciones
  for insert to authenticated
  with check (public.tr_nivel() = 'direccion');

drop policy if exists "tr edita secciones" on public.tr_secciones;
create policy "tr edita secciones" on public.tr_secciones
  for update to authenticated
  using (public.tr_nivel() = 'direccion')
  with check (public.tr_nivel() = 'direccion');

drop policy if exists "tr borra secciones" on public.tr_secciones;
create policy "tr borra secciones" on public.tr_secciones
  for delete to authenticated
  using (public.tr_nivel() = 'direccion');

-- Solo Direccion ve el historial. No hay politica de escritura: lo escribe el
-- disparador, que corre con permisos de la funcion.
drop policy if exists "tr direccion lee historial" on public.tr_secciones_historial;
create policy "tr direccion lee historial" on public.tr_secciones_historial
  for select to authenticated
  using (public.tr_nivel() = 'direccion');

-- Las imagenes de una pagina las sube y las quita solo Direccion, aunque la
-- ficha sea de equipo. Son politicas RESTRICTIVAS: se suman (Y) a las de
-- 20261215_0900 en vez de reemplazarlas, y la lectura no se toca.
drop policy if exists "tr imagenes de pagina crean" on public.tr_archivos;
create policy "tr imagenes de pagina crean" on public.tr_archivos
  as restrictive for insert to authenticated
  with check (not tr_archivos.de_pagina or public.tr_nivel() = 'direccion');

drop policy if exists "tr imagenes de pagina editan" on public.tr_archivos;
create policy "tr imagenes de pagina editan" on public.tr_archivos
  as restrictive for update to authenticated
  using (not tr_archivos.de_pagina or public.tr_nivel() = 'direccion')
  with check (not tr_archivos.de_pagina or public.tr_nivel() = 'direccion');

drop policy if exists "tr imagenes de pagina borran" on public.tr_archivos;
create policy "tr imagenes de pagina borran" on public.tr_archivos
  as restrictive for delete to authenticated
  using (not tr_archivos.de_pagina or public.tr_nivel() = 'direccion');
