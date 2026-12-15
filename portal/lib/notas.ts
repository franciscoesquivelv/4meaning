import type { SupabaseClient } from '@supabase/supabase-js'

// Las notas internas viven en tablas aparte porque las tablas de origen las lee
// la pareja. Estas solo las lee el equipo y solo las escribe Dirección.
export type TablaNotas = 'itinerary_notas' | 'event_team_notas' | 'families_notas'

const CLAVE: Record<TablaNotas, string> = {
  itinerary_notas: 'item_id',
  event_team_notas: 'member_id',
  families_notas: 'family_id',
}

// Guarda la nota, o la borra si el texto queda vacío. Devuelve el mensaje de
// error, o null si salió bien.
export async function guardarNota(
  supabase: SupabaseClient,
  tabla: TablaNotas,
  id: string,
  texto: string | null | undefined,
): Promise<string | null> {
  const clave = CLAVE[tabla]
  const nota = (texto ?? '').trim()
  if (!nota) {
    const { error } = await supabase.from(tabla).delete().eq(clave, id)
    return error ? error.message : null
  }
  const { error } = await supabase
    .from(tabla)
    .upsert({ [clave]: id, notas: nota, updated_at: new Date().toISOString() }, { onConflict: clave })
  return error ? error.message : null
}

// Una nota que llega unida a otra consulta (`select('..., itinerary_notas(notas)')`)
// viene como objeto, o como lista si la tabla no sabe que es uno a uno.
export function notaDe(unida: unknown): string | null {
  const fila = Array.isArray(unida) ? unida[0] : unida
  const texto = fila && typeof fila === 'object' ? (fila as { notas?: unknown }).notas : null
  return typeof texto === 'string' && texto ? texto : null
}
