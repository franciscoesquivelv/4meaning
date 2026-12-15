-- ============================================================
-- BIBLIOTECA DE TRASCENDENCIA, fase 1
-- Un solo lugar para todo lo que existe de Trascendencia: cada pieza tiene
-- una ficha (que es, para cuando, quien la ve, si sigue vigente) y, si cabe,
-- su archivo. Es independiente de las migraciones anteriores.
--
-- ESTE ARCHIVO NO LLEVA CONTENIDO. Solo estructura y permisos. El repositorio
-- es publico: ninguna ficha, precio, titulo ni manual vive aqui. Las fichas se
-- cargan despues desde fuera del repositorio.
--
-- Las politicas califican TODAS las columnas con el nombre de su tabla: dentro
-- de una subconsulta, una columna sin calificar se resuelve contra la tabla de
-- la subconsulta y la condicion queda siempre verdadera.
-- ============================================================

-- ── 1. Niveles ──────────────────────────────────────────────
-- Direccion: super_admin y admin. Equipo: staff. Nadie mas.
-- Una pareja (role = 'participant') no tiene nivel: no ve nada de aqui.

create or replace function public.tr_nivel()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select case public.my_role()
    when 'super_admin' then 'direccion'
    when 'admin'       then 'direccion'
    when 'staff'       then 'equipo'
    else null
  end
$$;

revoke all on function public.tr_nivel() from public, anon;
grant execute on function public.tr_nivel() to authenticated;

-- ── 2. Fichas ───────────────────────────────────────────────

create table if not exists public.tr_documentos (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique
                       check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  titulo             text not null check (length(btrim(titulo)) > 0),
  resumen            text,
  -- Etiqueta libre de lo que es: manual, guion, carta, acuerdo, plantilla...
  tipo               text,
  momento            text not null default 'todo_el_ano'
                       check (momento in (
                         'venta','contratacion','preparacion','retiro',
                         'entrega','seguimiento','todo_el_ano')),
  -- pagina: se lee y edita en el portal (fase 2). archivo: va al almacen.
  -- plantilla y generador: se copian o se imprimen (fases 4 y 5).
  -- dato: vive en una tabla con permisos y NO se sube como documento.
  -- enlace: solo apunta a donde vive (sitio, Notion, codigo).
  forma              text not null default 'archivo'
                       check (forma in ('pagina','archivo','plantilla','generador','dato','enlace')),
  -- Nace cerrado. Lo mas cerrado es el valor por defecto, siempre.
  audiencia          text not null default 'direccion'
                       check (audiencia in ('direccion','equipo','pareja')),
  estado             text not null default 'vigente'
                       check (estado in ('vigente','por_revisar','por_rehacer','por_completar','historico')),
  -- Que contiene que no debe salir de aqui.
  sensible           text[] not null default '{}',
  ubicacion_original text,
  nota               text,
  fecha_documento    date,
  -- Frente al manual vigente: si ya esta dentro, en parte, o no.
  en_manual          text check (en_manual in ('si','parcial','no')),
  orden              int not null default 0,
  creado_por         uuid references public.profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists tr_documentos_momento_idx on public.tr_documentos (momento, orden);
create index if not exists tr_documentos_estado_idx  on public.tr_documentos (estado);

create or replace function public.tr_tocar()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists tr_documentos_tocar on public.tr_documentos;
create trigger tr_documentos_tocar before update on public.tr_documentos
  for each row execute function public.tr_tocar();

-- ── 3. Archivos ─────────────────────────────────────────────

create table if not exists public.tr_archivos (
  id               uuid primary key default gen_random_uuid(),
  documento_id     uuid not null references public.tr_documentos(id) on delete cascade,
  bucket           text not null default 'trascendencia-archivos'
                     check (bucket = 'trascendencia-archivos'),
  path             text not null,
  nombre           text not null,
  mime             text,
  peso_bytes       bigint,
  version_etiqueta text,
  es_pdf_oficial   boolean not null default false,
  subido_por       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  unique (bucket, path)
);

create index if not exists tr_archivos_documento_idx on public.tr_archivos (documento_id);

-- ── 4. Rastro ───────────────────────────────────────────────
-- Quien abrio o se llevo que archivo y cuando.

create table if not exists public.tr_descargas (
  id             uuid primary key default gen_random_uuid(),
  archivo_id     uuid not null references public.tr_archivos(id) on delete cascade,
  profile_id     uuid not null references public.profiles(id) on delete cascade,
  descargado_at  timestamptz not null default now(),
  descargo       boolean not null default false,
  ip             text,
  user_agent     text
);

create index if not exists tr_descargas_archivo_idx on public.tr_descargas (archivo_id, descargado_at desc);

-- ── 5. Permisos ─────────────────────────────────────────────
-- Quien ve que:
--   direccion  todo
--   equipo     lo marcado equipo o pareja (lo que una pareja llegara a ver)
--   pareja     nada, en esta fase: nada llega a una pareja sin una liberacion
--              por evento, y esa pieza se construye en la fase 3
-- Quien escribe:
--   direccion  todo
--   equipo     solo fichas marcadas equipo, y no puede cambiarles la audiencia
--              (con la guarda de USING y de WITH CHECK a la vez)

alter table public.tr_documentos enable row level security;
alter table public.tr_archivos   enable row level security;
alter table public.tr_descargas  enable row level security;

revoke all on public.tr_documentos, public.tr_archivos, public.tr_descargas from anon;

-- Fichas
drop policy if exists "tr ve fichas" on public.tr_documentos;
create policy "tr ve fichas" on public.tr_documentos
  for select to authenticated
  using (
    public.tr_nivel() = 'direccion'
    or (public.tr_nivel() = 'equipo' and tr_documentos.audiencia in ('equipo','pareja'))
  );

drop policy if exists "tr crea fichas" on public.tr_documentos;
create policy "tr crea fichas" on public.tr_documentos
  for insert to authenticated
  with check (
    public.tr_nivel() = 'direccion'
    or (public.tr_nivel() = 'equipo' and tr_documentos.audiencia = 'equipo')
  );

drop policy if exists "tr edita fichas" on public.tr_documentos;
create policy "tr edita fichas" on public.tr_documentos
  for update to authenticated
  using (
    public.tr_nivel() = 'direccion'
    or (public.tr_nivel() = 'equipo' and tr_documentos.audiencia = 'equipo')
  )
  with check (
    public.tr_nivel() = 'direccion'
    or (public.tr_nivel() = 'equipo' and tr_documentos.audiencia = 'equipo')
  );

drop policy if exists "tr borra fichas" on public.tr_documentos;
create policy "tr borra fichas" on public.tr_documentos
  for delete to authenticated
  using (public.tr_nivel() = 'direccion');

-- Archivos: heredan la visibilidad de su ficha. La subconsulta lee
-- tr_documentos como quien pregunta, o sea ya filtrada por sus politicas.
drop policy if exists "tr ve archivos" on public.tr_archivos;
create policy "tr ve archivos" on public.tr_archivos
  for select to authenticated
  using (
    exists (select 1 from public.tr_documentos d where d.id = tr_archivos.documento_id)
  );

drop policy if exists "tr crea archivos" on public.tr_archivos;
create policy "tr crea archivos" on public.tr_archivos
  for insert to authenticated
  with check (
    exists (
      select 1 from public.tr_documentos d
      where d.id = tr_archivos.documento_id
        and (public.tr_nivel() = 'direccion'
             or (public.tr_nivel() = 'equipo' and d.audiencia = 'equipo'))
    )
  );

drop policy if exists "tr edita archivos" on public.tr_archivos;
create policy "tr edita archivos" on public.tr_archivos
  for update to authenticated
  using (
    exists (
      select 1 from public.tr_documentos d
      where d.id = tr_archivos.documento_id
        and (public.tr_nivel() = 'direccion'
             or (public.tr_nivel() = 'equipo' and d.audiencia = 'equipo'))
    )
  )
  with check (
    exists (
      select 1 from public.tr_documentos d
      where d.id = tr_archivos.documento_id
        and (public.tr_nivel() = 'direccion'
             or (public.tr_nivel() = 'equipo' and d.audiencia = 'equipo'))
    )
  );

drop policy if exists "tr borra archivos" on public.tr_archivos;
create policy "tr borra archivos" on public.tr_archivos
  for delete to authenticated
  using (
    exists (
      select 1 from public.tr_documentos d
      where d.id = tr_archivos.documento_id
        and (public.tr_nivel() = 'direccion'
             or (public.tr_nivel() = 'equipo' and d.audiencia = 'equipo'))
    )
  );

-- Rastro: cualquiera con acceso al archivo deja el suyo; solo direccion lo lee.
drop policy if exists "tr deja rastro" on public.tr_descargas;
create policy "tr deja rastro" on public.tr_descargas
  for insert to authenticated
  with check (
    tr_descargas.profile_id = auth.uid()
    and exists (select 1 from public.tr_archivos a where a.id = tr_descargas.archivo_id)
  );

drop policy if exists "tr direccion lee rastro" on public.tr_descargas;
create policy "tr direccion lee rastro" on public.tr_descargas
  for select to authenticated
  using (public.tr_nivel() = 'direccion');

-- ── 6. Almacen ──────────────────────────────────────────────
-- Privado, sin ninguna politica de lectura: todo acceso pasa por una ruta del
-- servidor que verifica nivel y firma una URL de cinco minutos. El tope de
-- 50 MB es el del plan gratuito.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trascendencia-archivos', 'trascendencia-archivos', false, 52428800,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.presentationml.slideshow',
    'image/jpeg','image/png','image/webp','image/svg+xml',
    'text/plain','text/markdown','text/csv',
    'video/mp4'
  ]
)
on conflict (id) do update
  set file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types,
      public             = false;
