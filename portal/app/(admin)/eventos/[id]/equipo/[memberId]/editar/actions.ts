'use server'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { guardarNota } from '@/lib/notas'

export async function updateTeamMember(
  eventId: string,
  memberId: string,
  data: { nombre: string; rol: string; bio_publica?: string; notas_equipo?: string; orden?: number }
): Promise<{ error: string } | void> {
  try {
    const supabase = createClient()
    const { notas_equipo, ...datos } = data
    const { error } = await supabase
      .from('event_team')
      .update(datos)
      .eq('id', memberId)
      .eq('event_id', eventId)
    if (error) return { error: error.message }
    const errNota = await guardarNota(supabase, 'event_team_notas', memberId, notas_equipo)
    if (errNota) return { error: errNota }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Error desconocido' }
  }
  // `redirect` funciona lanzando una excepcion. Dentro del try, el catch de
  // arriba la atrapaba y el formulario mostraba "NEXT_REDIRECT" como error
  // aunque los datos ya estaban guardados.
  revalidatePath(`/eventos/${eventId}/equipo`)
  redirect(`/eventos/${eventId}/equipo`)
}
