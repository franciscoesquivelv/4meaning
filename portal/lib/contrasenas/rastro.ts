import type { SupabaseClient } from '@supabase/supabase-js'

export type Accion = 'ver' | 'copiar' | 'ver_notas' | 'copiar_notas' | 'crear' | 'cambiar' | 'borrar'

// Cada vez que alguien ve, copia, crea, cambia o borra una contraseña queda
// una fila: quien, que y cuando. Solo Dirección la lee (politica de la base).
//
// Devuelve false si no se pudo escribir. Quien llama decide: para VER una
// contrasena, sin rastro no se muestra.
export async function dejarRastro(
  supabase: SupabaseClient,
  datos: { contrasenaId: string | null; nombre: string; profileId: string; accion: Accion; ip?: string | null },
): Promise<boolean> {
  const { error } = await supabase.from('tr_contrasenas_rastro').insert({
    contrasena_id: datos.contrasenaId,
    nombre: datos.nombre,
    profile_id: datos.profileId,
    accion: datos.accion,
    ip: datos.ip ?? null,
  })
  return !error
}

export const ipDe = (headers: Headers) =>
  headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
