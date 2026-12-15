import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { BUCKET, VIDA_FIRMADA_SEGUNDOS, servicio } from '@/lib/biblioteca/acceso'

// Puerta de lectura de la pareja. El bucket es privado y la pareja no lee
// `tr_archivos`: la fila solo aparece en la vista `materiales_pareja_archivos`
// si el archivo es de algo liberado al evento de su familia. Si no aparece, 404.
// Un 403 confirmaria que el archivo existe.
//
// Cada apertura deja rastro. El rastro se escribe con la llave de servicio
// porque la pareja no tiene politica de escritura sobre `tr_descargas`; el
// `profile_id` es siempre el de quien pidio, nunca uno recibido.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const no = () => NextResponse.json({ error: 'No encontrado.' }, { status: 404 })
  if (!UUID.test(params.id)) return no()

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return no()

  const { data: visible } = await supabase
    .from('materiales_pareja_archivos')
    .select('id')
    .eq('id', params.id)
    .eq('de_pagina', false)
    .maybeSingle()
  if (!visible) return no()

  const admin = servicio()
  const { data: archivo } = await admin
    .from('tr_archivos').select('id, path, nombre').eq('id', visible.id).maybeSingle()
  if (!archivo) return no()

  const descargar = request.nextUrl.searchParams.get('descargar') === '1'
  const { data: firmada, error } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(archivo.path, VIDA_FIRMADA_SEGUNDOS, descargar ? { download: archivo.nombre } : undefined)
  if (error || !firmada) {
    return NextResponse.json({ error: 'No se pudo abrir el archivo.' }, { status: 500 })
  }

  // Primero el rastro, despues el salto: un archivo abierto sin rastro no
  // debe existir.
  const { error: errorRastro } = await admin.from('tr_descargas').insert({
    archivo_id: archivo.id,
    profile_id: user.id,
    descargo: descargar,
    ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
    user_agent: request.headers.get('user-agent')?.slice(0, 300) ?? null,
  })
  if (errorRastro) {
    return NextResponse.json({ error: 'No se pudo abrir el archivo.' }, { status: 500 })
  }

  return NextResponse.redirect(firmada.signedUrl, 307)
}
