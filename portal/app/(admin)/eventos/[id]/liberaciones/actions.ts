'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'

// Un server action es un endpoint HTTP: lo puede invocar cualquiera. Aqui se
// comprueba quien es y la base decide lo demas: solo Direccion inserta o borra
// en `tr_liberaciones`, y un disparador rechaza lo que no se puede liberar.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type Resultado = { error?: string }

export async function liberar(eventId: string, documentoId: string): Promise<Resultado> {
  if (!UUID.test(eventId) || !UUID.test(documentoId)) return { error: 'Solicitud no válida.' }
  const quien = await quienEs()
  if (!quien || quien.nivel !== 'direccion') return { error: 'Esto lo hace solo Dirección.' }

  const supabase = createClient()
  const { data: ficha } = await supabase
    .from('tr_documentos').select('titulo').eq('id', documentoId).maybeSingle()
  if (!ficha) return { error: 'No se encontró el material.' }

  const { error } = await supabase
    .from('tr_liberaciones')
    .insert({ documento_id: documentoId, event_id: eventId, liberado_por: quien.userId })
  if (error) {
    return { error: error.code === '23505' ? 'Ya estaba liberado a este evento.' : error.message }
  }

  // El aviso es lo que la pareja ve primero. Si falla, lo liberado sigue
  // liberado y se dice, para no dejar a medias una cosa que ya se hizo.
  const { error: errorAviso } = await supabase.from('announcements').insert({
    event_id: eventId,
    tipo: 'info',
    titulo: `Nuevo material: ${ficha.titulo}`,
    cuerpo: 'Está disponible en la sección Materiales.',
    published: true,
    created_by: quien.userId,
  })

  revalidatePath(`/eventos/${eventId}/liberaciones`)
  return errorAviso ? { error: 'Se liberó, pero no se pudo publicar el aviso.' } : {}
}

export async function retirar(eventId: string, documentoId: string): Promise<Resultado> {
  if (!UUID.test(eventId) || !UUID.test(documentoId)) return { error: 'Solicitud no válida.' }
  const quien = await quienEs()
  if (!quien || quien.nivel !== 'direccion') return { error: 'Esto lo hace solo Dirección.' }

  const { data, error } = await createClient()
    .from('tr_liberaciones')
    .delete()
    .eq('documento_id', documentoId)
    .eq('event_id', eventId)
    .select('documento_id')
  if (error) return { error: error.message }
  if (!data?.length) return { error: 'No estaba liberado a este evento.' }

  revalidatePath(`/eventos/${eventId}/liberaciones`)
  return {}
}
