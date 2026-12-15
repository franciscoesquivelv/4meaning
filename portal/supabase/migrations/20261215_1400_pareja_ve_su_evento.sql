-- La pareja lee los datos de SU evento por una vista, no por la tabla.
--
-- La política "Participante ve su evento" de schema.sql nunca funcionó:
-- dentro del `exists`, `f.event_id = id` resuelve `id` como `families.id` y no
-- como `events.id`, así que no coincide nunca. Medido el 2026-12-15 con una
-- pareja de prueba: ni Inicio ni "Información del retiro" encontraban el
-- evento, y sin fechas la app no sabía cuándo el retiro había terminado.
--
-- Arreglar la política tal cual abriría la fila entera, y `events` lleva
-- `notas_internas`, `costo_por_pareja`, `ingreso_estimado`, `primer_deposito`,
-- `contacto_capitulo` y `notas_comerciales`. Por eso la tabla queda como está
-- y la pareja lee una vista con solo lo que se le puede mostrar. El equipo
-- también la lee, para que la previa de la app siga funcionando.
--
-- No toca datos. Se puede correr más de una vez.

begin;

create or replace view public.evento_pareja
with (security_barrier = true) as
select e.id, e.nombre, e.capitulo, e.ciudad, e.pais, e.ubicacion,
       e.fecha_inicio, e.fecha_fin, e.nube_url,
       e.info_logistica, e.info_que_llevar, e.info_vestimenta, e.info_emergencia
from public.events e
where public.is_staff()
   or exists (
     select 1 from public.families f
     where f.event_id = e.id
       and (f.user_id1 = auth.uid() or f.user_id2 = auth.uid())
   );

revoke all on public.evento_pareja from anon, public;
grant select on public.evento_pareja to authenticated;

commit;
