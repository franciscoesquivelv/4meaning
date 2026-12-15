import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import { SinClave, ValorIlegible, descifrar } from '@/lib/contrasenas/cifrado'
import { dejarRastro, ipDe, type Accion } from '@/lib/contrasenas/rastro'

// Puerta unica para ver una contraseña. La pantalla NUNCA trae el valor: lo
// pide aqui, con un clic, y se borra de la pantalla a los 30 segundos.
//
// - POST y no GET: una respuesta de GET se puede cachear, precargar o quedar
//   en el historial. Esta lleva `no-store`.
// - 404 y no 403 cuando no hay acceso: un 403 confirma que el id existe.
// - Se lee con el cliente de la persona: si la base no le deja ver la fila,
//   no aparece. La regla real vive en las politicas, no aqui.
// - Primero el rastro, despues el valor. Si el rastro falla, no se muestra.
// - Se exige JSON y, cuando el navegador manda Origin, que sea este mismo
//   sitio. Un formulario de otra pagina no puede disparar esta ruta.

const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' }
const no = (status: number, error: string) => NextResponse.json({ error }, { status, headers: NO_STORE })

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const origen = request.headers.get('origin')
  if (origen && new URL(origen).host !== request.headers.get('host')) return no(403, 'Solicitud no permitida.')
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) return no(415, 'Solicitud no permitida.')

  const quien = await quienEs()
  if (!quien) return no(404, 'No encontrado.')

  let cuerpo: { campo?: unknown; accion?: unknown }
  try { cuerpo = await request.json() } catch { return no(400, 'Solicitud no válida.') }
  const campo = cuerpo.campo === 'notas' ? 'notas' : cuerpo.campo === 'secreto' ? 'secreto' : null
  const copiar = cuerpo.accion === 'copiar'
  if (!campo || (cuerpo.accion !== 'ver' && cuerpo.accion !== 'copiar')) return no(400, 'Solicitud no válida.')

  const supabase = createClient()
  const { data: fila } = await supabase
    .from('tr_contrasenas')
    .select('id, nombre, secreto, notas_secretas')
    .eq('id', params.id)
    .maybeSingle()
  if (!fila) return no(404, 'No encontrado.')

  const cifrado = campo === 'secreto' ? fila.secreto : fila.notas_secretas
  if (!cifrado) return no(404, 'No hay nada guardado en ese campo.')

  const accion: Accion = campo === 'secreto' ? (copiar ? 'copiar' : 'ver') : (copiar ? 'copiar_notas' : 'ver_notas')
  const rastro = await dejarRastro(supabase, {
    contrasenaId: fila.id, nombre: fila.nombre, profileId: quien.userId, accion, ip: ipDe(request.headers),
  })
  if (!rastro) return no(500, 'No se pudo registrar el acceso, y sin registro no se muestra.')

  try {
    const valor = descifrar(cifrado, fila.id, campo === 'secreto' ? 'secreto' : 'notas')
    return NextResponse.json({ valor }, { headers: NO_STORE })
  } catch (e) {
    if (e instanceof SinClave) return no(503, 'Falta la clave de cifrado en el servidor.')
    if (e instanceof ValorIlegible) return no(500, 'Este valor no se puede descifrar. Guardarlo de nuevo.')
    return no(500, 'No se pudo abrir.')
  }
}
