-- Las notas internas salen de las tablas que la pareja puede leer.
--
-- Una política de Postgres decide qué filas se ven, no qué columnas. La pareja
-- lee su familia, su itinerario y el equipo de su evento, así que
-- `notas_staff`, `notas_equipo` y `families.notas` le llegaban con la fila.
-- Aquí cada nota pasa a su propia tabla, que solo lee el equipo y solo escribe
-- Dirección, y las columnas se eliminan.
--
-- `agreements.notas_admin` no la usa ninguna pantalla y estaba vacía: se elimina.
--
-- Copia lo que hubiera antes de eliminar. Corre entero o no corre, y se puede
-- correr más de una vez.

begin;

create table if not exists public.itinerary_notas (
  item_id    uuid primary key references public.itinerary_items(id) on delete cascade,
  notas      text not null check (length(btrim(notas)) > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.event_team_notas (
  member_id  uuid primary key references public.event_team(id) on delete cascade,
  notas      text not null check (length(btrim(notas)) > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.families_notas (
  family_id  uuid primary key references public.families(id) on delete cascade,
  notas      text not null check (length(btrim(notas)) > 0),
  updated_at timestamptz not null default now()
);

do $permisos$
declare
  t text;
begin
  foreach t in array array['itinerary_notas', 'event_team_notas', 'families_notas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);

    execute format('drop policy if exists %I on public.%I', 'Equipo lee notas', t);
    execute format('create policy %I on public.%I for select using (public.is_staff())', 'Equipo lee notas', t);

    execute format('drop policy if exists %I on public.%I', 'Direccion gestiona notas', t);
    execute format($p$
      create policy %I on public.%I for all
        using (public.my_role() in ('super_admin', 'admin'))
        with check (public.my_role() in ('super_admin', 'admin'))
    $p$, 'Direccion gestiona notas', t);
  end loop;
end
$permisos$;

-- Copiar lo que hubiera y eliminar las columnas, solo si todavía existen.
do $mover$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'itinerary_items' and column_name = 'notas_staff') then
    execute $q$
      insert into public.itinerary_notas (item_id, notas)
      select id, notas_staff from public.itinerary_items
      where notas_staff is not null and length(btrim(notas_staff)) > 0
      on conflict (item_id) do nothing
    $q$;
    execute 'alter table public.itinerary_items drop column notas_staff';
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'event_team' and column_name = 'notas_equipo') then
    execute $q$
      insert into public.event_team_notas (member_id, notas)
      select id, notas_equipo from public.event_team
      where notas_equipo is not null and length(btrim(notas_equipo)) > 0
      on conflict (member_id) do nothing
    $q$;
    execute 'alter table public.event_team drop column notas_equipo';
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'families' and column_name = 'notas') then
    execute $q$
      insert into public.families_notas (family_id, notas)
      select id, notas from public.families
      where notas is not null and length(btrim(notas)) > 0
      on conflict (family_id) do nothing
    $q$;
    execute 'alter table public.families drop column notas';
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'agreements' and column_name = 'notas_admin') then
    execute 'alter table public.agreements drop column notas_admin';
  end if;
end
$mover$;

commit;

-- Para comprobar después de correrlo (no debe devolver ninguna fila):
-- select table_name, column_name from information_schema.columns
-- where table_schema = 'public'
--   and ((table_name, column_name) in (('itinerary_items','notas_staff'), ('event_team','notas_equipo'),
--                                      ('families','notas'), ('agreements','notas_admin')));
