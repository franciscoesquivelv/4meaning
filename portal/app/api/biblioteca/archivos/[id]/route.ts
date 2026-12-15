import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { BUCKET, VIDA_FIRMADA_SEGUNDOS, quienEs, servicio } from '@/lib/biblioteca/acceso'

// Puerta unica de lectura. El bucket es privado y no tiene politica para
// nadie: todo pasa por aqui.
//
// DEVUELVE 404, NO 403, cuando no hay acceso. Un 403 confirma que el archivo
// existe y permite sondear el catalogo preguntando por ids. El archivo se lee
// con el cliente de la persona: si las politicas de la base no le dejan ver
// la ficha, la fila no aparece y es un 404.
//
// Cada apertura deja rastro (quien, cuando, si lo descargo).

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const quien = await quienEs()
  if (!quien) return NextResponse.json({ error: 'No encontrado.' }, { status: 404 })

  const supabase = createClient()
  const { data: archivo } = await supabase
    .from('tr_archivos')
    .select('id, path, nombre')
    .eq('id', params.id)
    .maybeSingle()
  if (!archivo) return NextResponse.json({ error: 'No encontrado.' }, { status: 404 })

  const descargar = request.nextUrl.searchParams.get('descargar') === '1'

  const { data: firmada, error } = await servicio().storage
    .from(BUCKET)
    .createSignedUrl(archivo.path, VIDA_FIRMADA_SEGUNDOS, descargar ? { download: archivo.nombre } : undefined)
  if (error || !firmada) {
    return NextResponse.json({ error: 'No se pudo abrir el archivo.' }, { status: 500 })
  }

  // Primero el rastro, despues el salto: un archivo abierto sin rastro no
  // debe existir. Si el rastro falla, no se abre.
  const { error: errorRastro } = await supabase.from('tr_descargas').insert({
    archivo_id: archivo.id,
    profile_id: quien.userId,
    descargo: descargar,
    ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
    user_agent: request.headers.get('user-agent')?.slice(0, 300) ?? null,
  })
  if (errorRastro) {
    return NextResponse.json({ error: 'No se pudo abrir el archivo.' }, { status: 500 })
  }

  return NextResponse.redirect(firmada.signedUrl, 307)
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  const quien = await quienEs()
  if (!quien) return NextResponse.json({ error: 'No encontrado.' }, { status: 404 })

  const supabase = createClient()
  const { data: archivo } = await supabase
    .from('tr_archivos').select('id, path').eq('id', params.id).maybeSingle()
  if (!archivo) return NextResponse.json({ error: 'No encontrado.' }, { status: 404 })

  // La fila se borra con el cliente de la persona. Si la politica no le deja,
  // no se borra nada y el objeto del almacen queda donde esta.
  const { data: borradas } = await supabase
    .from('tr_archivos').delete().eq('id', params.id).select('id')
  if (!borradas || borradas.length === 0) {
    return NextResponse.json({ error: 'Esta ficha solo la modifica Dirección.' }, { status: 403 })
  }

  await servicio().storage.from(BUCKET).remove([archivo.path])
  return NextResponse.json({ ok: true })
}
