-- Cada pareja lee solo lo de su evento, y solo sus propios documentos.
--
-- Las políticas anteriores escribían `f.event_id = event_id` dentro de una
-- subconsulta sobre `families f`. Como `families` también tiene `event_id`,
-- Postgres lo resolvía como `f.event_id = f.event_id`: siempre verdadero.
-- Aquí cada columna va con el nombre de su tabla.
--
-- No toca datos. Corre entero o no corre.

begin;

drop policy if exists "Participante ve documentos" on public.documents;
create policy "Participante ve documentos" on public.documents
  for select using (
    documents.visibilidad in ('participant','all')
    and exists (
      select 1 from public.families f
      where (f.user_id1 = auth.uid() or f.user_id2 = auth.uid())
        and (
          documents.family_id = f.id
          or (documents.family_id is null and documents.event_id = f.event_id)
        )
    )
  );

drop policy if exists "Participante ve su itinerario" on public.itinerary_items;
create policy "Participante ve su itinerario" on public.itinerary_items
  for select using (
    itinerary_items.visibilidad in ('participant','all')
    and exists (
      select 1 from public.families f
      where f.event_id = itinerary_items.event_id
        and (f.user_id1 = auth.uid() or f.user_id2 = auth.uid())
    )
  );

drop policy if exists "Participante ve avisos publicados" on public.announcements;
create policy "Participante ve avisos publicados" on public.announcements
  for select using (
    announcements.published = true
    and exists (
      select 1 from public.families f
      where f.event_id = announcements.event_id
        and (f.user_id1 = auth.uid() or f.user_id2 = auth.uid())
    )
  );

drop policy if exists "Participante ve bio publica" on public.event_team;
create policy "Participante ve bio publica" on public.event_team
  for select using (
    event_team.bio_publica is not null
    and exists (
      select 1 from public.families f
      where f.event_id = event_team.event_id
        and (f.user_id1 = auth.uid() or f.user_id2 = auth.uid())
    )
  );

-- Estas dos tablas no se crean en el repositorio: solo se tocan si existen.
do $bloques$
begin
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='event_content_blocks'
               and column_name='event_id') then
    execute 'alter table public.event_content_blocks enable row level security';
    execute 'drop policy if exists "Participante ve content_blocks activos" on public.event_content_blocks';
    execute $p$
      create policy "Participante ve content_blocks activos" on public.event_content_blocks
        for select using (
          event_content_blocks.activo = true
          and exists (
            select 1 from public.families f
            where f.event_id = event_content_blocks.event_id
              and (f.user_id1 = auth.uid() or f.user_id2 = auth.uid())
          )
        )
    $p$;
    execute 'drop policy if exists "Staff ve content_blocks" on public.event_content_blocks';
    execute 'create policy "Staff ve content_blocks" on public.event_content_blocks for select using (public.is_staff())';
    execute 'drop policy if exists "Admin gestiona content_blocks" on public.event_content_blocks';
    execute $p$create policy "Admin gestiona content_blocks" on public.event_content_blocks
      for all using (public.my_role() in ('super_admin','admin'))$p$;
    -- SQL que quedó escrito en un comentario del código: abría la tabla a cualquiera.
    execute 'drop policy if exists "staff can manage content blocks" on public.event_content_blocks';
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='team_members'
               and column_name='event_id') then
    execute 'drop policy if exists "Participante ve equipo" on public.team_members';
    execute $p$
      create policy "Participante ve equipo" on public.team_members
        for select using (
          exists (
            select 1 from public.families f
            where f.event_id = team_members.event_id
              and (f.user_id1 = auth.uid() or f.user_id2 = auth.uid())
          )
        )
    $p$;
  end if;
end
$bloques$;

commit;

-- Para comprobar después de correrlo (no debe devolver ninguna fila):
-- select tablename, policyname from pg_policies
-- where qual like '%f.event_id = f.event_id%';
