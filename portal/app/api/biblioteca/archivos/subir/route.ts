import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { BUCKET, motivoRechazo, puedeEscribir, quienEs, servicio } from '@/lib/biblioteca/acceso'
import type { IdAudiencia } from '@/lib/biblioteca/vocabulario'

// Emite una URL firmada de SUBIDA: el archivo va del navegador a Storage sin
// pasar por el servidor de Next, que tiene limite de cuerpo.
//
// /api/ queda fuera del control de sesion del middleware: esta ruta se
// comprueba sola. La ficha se lee con el cliente de la persona, o sea que
// las politicas de la base deciden si la ve; si no la ve, es un 404.

export async function POST(request: NextRequest) {
  const quien = await quienEs()
  if (!quien) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })

  let cuerpo: { documento_id?: string; nombre?: string; mime?: string; bytes?: number }
  try {
    cuerpo = await request.json()
  } catch {
    return NextResponse.json({ error: 'Cuerpo inválido.' }, { status: 400 })
  }

  const { documento_id, nombre, mime, bytes } = cuerpo
  if (!documento_id || !nombre || !mime || typeof bytes !== 'number') {
    return NextResponse.json({ error: 'Faltan datos del archivo.' }, { status: 400 })
  }

  const rechazo = motivoRechazo(mime, bytes)
  if (rechazo) return NextResponse.json({ error: rechazo }, { status: 422 })

  const supabase = createClient()
  const { data: ficha } = await supabase
    .from('tr_documentos').select('id, audiencia').eq('id', documento_id).maybeSingle()
  if (!ficha) return NextResponse.json({ error: 'No encontrado.' }, { status: 404 })
  if (!puedeEscribir(quien.nivel, ficha.audiencia as IdAudiencia)) {
    return NextResponse.json({ error: 'Esta ficha solo la modifica Dirección.' }, { status: 403 })
  }

  // El nombre original se guarda en la fila, no en la ruta: un nombre de
  // archivo puede traer acentos, espacios y datos de personas.
  const crudo = nombre.includes('.') ? nombre.split('.').pop()! : 'bin'
  const extension = crudo.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin'
  const ruta = `${documento_id}/${crypto.randomUUID()}.${extension}`

  const { data, error } = await servicio().storage.from(BUCKET).createSignedUploadUrl(ruta)
  if (error || !data) {
    return NextResponse.json({ error: 'No se pudo preparar la subida.' }, { status: 500 })
  }

  return NextResponse.json({ ruta, token: data.token })
}
