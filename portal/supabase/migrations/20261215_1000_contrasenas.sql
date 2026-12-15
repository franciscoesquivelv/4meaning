-- ============================================================
-- CONTRASENAS, un solo lugar para los accesos de Trascendencia y de la casa
-- Depende de 20261215_0900_biblioteca_trascendencia.sql (usa tr_nivel()).
--
-- LA BASE NUNCA GUARDA UNA CONTRASENA EN CLARO. Cada secreto llega aqui ya
-- cifrado (AES-256-GCM) por el servidor de la app, con una clave que vive en
-- las variables de entorno de Vercel y NO en esta base. Quien lea la tabla,
-- incluso con la llave de servicio, ve texto cifrado. Una restriccion de
-- formato impide, ademas, que alguien escriba un texto plano por accidente
-- desde la API o el editor SQL.
--
-- ESTE ARCHIVO NO LLEVA CONTENIDO: solo estructura y permisos.
-- ============================================================

create table if not exists public.tr_contrasenas (
  id                  uuid primary key default gen_random_uuid(),
  nombre              text not null check (length(btrim(nombre)) > 0),
  categoria           text not null default 'otro'
                        check (categoria in ('plataforma','correo','redes','proveedor','dispositivo','otro')),
  url                 text,
  usuario             text,
  -- Cifrados: v1.<iv>.<etiqueta>.<texto>, todo en base64url.
  secreto             text not null
                        check (secreto ~ '^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  notas_secretas      text
                        check (notas_secretas is null
                               or notas_secretas ~ '^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  -- Esta nota NO es secreta: se ve en la lista. No va ahi ninguna clave.
  nota                text,
  -- Nace cerrado: solo Direccion. El equipo ve lo que se marca "equipo".
  audiencia           text not null default 'direccion'
                        check (audiencia in ('direccion','equipo')),
  secreto_cambiado_at timestamptz not null default now(),
  creado_por          uuid references public.profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists tr_contrasenas_nombre_idx on public.tr_contrasenas (lower(nombre));

drop trigger if exists tr_contrasenas_tocar on public.tr_contrasenas;
create trigger tr_contrasenas_tocar before update on public.tr_contrasenas
  for each row execute function public.tr_tocar();

-- Rastro: quien vio, copio, creo o cambio cada una. Si la contrasena se borra,
-- el rastro se queda (con el nombre guardado aparte).
create table if not exists public.tr_contrasenas_rastro (
  id              uuid primary key default gen_random_uuid(),
  contrasena_id   uuid references public.tr_contrasenas(id) on delete set null,
  nombre          text not null,
  profile_id      uuid not null references public.profiles(id) on delete cascade,
  accion          text not null check (accion in ('ver','copiar','ver_notas','copiar_notas','crear','cambiar','borrar')),
  ip              text,
  created_at      timestamptz not null default now()
);

create index if not exists tr_contrasenas_rastro_idx on public.tr_contrasenas_rastro (contrasena_id, created_at desc);

-- Permisos. Direccion ve y escribe todo; el equipo solo lo marcado "equipo", y
-- no puede cambiar la audiencia (USING y WITH CHECK a la vez). Una pareja y
-- quien no inicio sesion no ven nada.
alter table public.tr_contrasenas        enable row level security;
alter table public.tr_contrasenas_rastro enable row level security;

revoke all on public.tr_contrasenas, public.tr_contrasenas_rastro from anon;

drop policy if exists "tr ve contrasenas" on public.tr_contrasenas;
create policy "tr ve contrasenas" on public.tr_contrasenas
  for select to authenticated
  using (
    public.tr_nivel() = 'direccion'
    or (public.tr_nivel() = 'equipo' and tr_contrasenas.audiencia = 'equipo')
  );

drop policy if exists "tr crea contrasenas" on public.tr_contrasenas;
create policy "tr crea contrasenas" on public.tr_contrasenas
  for insert to authenticated
  with check (
    public.tr_nivel() = 'direccion'
    or (public.tr_nivel() = 'equipo' and tr_contrasenas.audiencia = 'equipo')
  );

drop policy if exists "tr edita contrasenas" on public.tr_contrasenas;
create policy "tr edita contrasenas" on public.tr_contrasenas
  for update to authenticated
  using (
    public.tr_nivel() = 'direccion'
    or (public.tr_nivel() = 'equipo' and tr_contrasenas.audiencia = 'equipo')
  )
  with check (
    public.tr_nivel() = 'direccion'
    or (public.tr_nivel() = 'equipo' and tr_contrasenas.audiencia = 'equipo')
  );

drop policy if exists "tr borra contrasenas" on public.tr_contrasenas;
create policy "tr borra contrasenas" on public.tr_contrasenas
  for delete to authenticated
  using (public.tr_nivel() = 'direccion');

-- Rastro: cada quien deja el suyo, sobre algo que puede ver (o que acaba de
-- borrar, en cuyo caso no hay fila y contrasena_id va vacio); solo Direccion lo lee.
drop policy if exists "tr deja rastro de contrasenas" on public.tr_contrasenas_rastro;
create policy "tr deja rastro de contrasenas" on public.tr_contrasenas_rastro
  for insert to authenticated
  with check (
    tr_contrasenas_rastro.profile_id = auth.uid()
    and public.tr_nivel() is not null
    and (
      tr_contrasenas_rastro.contrasena_id is null
      or exists (select 1 from public.tr_contrasenas c where c.id = tr_contrasenas_rastro.contrasena_id)
    )
  );

drop policy if exists "tr direccion lee rastro de contrasenas" on public.tr_contrasenas_rastro;
create policy "tr direccion lee rastro de contrasenas" on public.tr_contrasenas_rastro
  for select to authenticated
  using (public.tr_nivel() = 'direccion');
