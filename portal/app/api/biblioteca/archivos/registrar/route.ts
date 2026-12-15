import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { BUCKET, motivoRechazo, puedeEscribir, quienEs, servicio } from '@/lib/biblioteca/acceso'
import type { IdAudiencia } from '@/lib/biblioteca/vocabulario'

// Registra en `tr_archivos` un archivo que ya subio el navegador. Va aparte de
// la subida a proposito: si el navegador se cae a mitad, no queda una fila
// apuntando a un objeto que no existe.
//
// El mime y el peso NO se toman de lo que declara el cliente: se leen de la
// metadata que Storage mismo registro al recibir el archivo.

export async function POST(request: NextRequest) {
  const quien = await quienEs()
  if (!quien) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })

  let cuerpo: {
    documento_id?: string; ruta?: string; nombre?: string
    version_etiqueta?: string; es_pdf_oficial?: boolean
  }
  try {
    cuerpo = await request.json()
  } catch {
    return NextResponse.json({ error: 'Cuerpo inválido.' }, { status: 400 })
  }

  const { documento_id, ruta, nombre, version_etiqueta, es_pdf_oficial } = cuerpo
  if (!documento_id || !ruta || !nombre) {
    return NextResponse.json({ error: 'Faltan datos del archivo.' }, { status: 400 })
  }
  // Solo se registra un objeto que vive bajo la carpeta de esa ficha. Sin
  // esto, alguien podria colgar de su ficha el archivo de otra.
  if (!ruta.startsWith(`${documento_id}/`) || ruta.includes('..')) {
    return NextResponse.json({ error: 'Ruta inválida.' }, { status: 400 })
  }

  const supabase = createClient()
  const { data: ficha } = await supabase
    .from('tr_documentos').select('id, audiencia').eq('id', documento_id).maybeSingle()
  if (!ficha) return NextResponse.json({ error: 'No encontrado.' }, { status: 404 })
  if (!puedeEscribir(quien.nivel, ficha.audiencia as IdAudiencia)) {
    return NextResponse.json({ error: 'Esta ficha solo la modifica Dirección.' }, { status: 403 })
  }

  const service = servicio()
  const { data: info, error: errorInfo } = await service.storage.from(BUCKET).info(ruta)
  if (errorInfo || !info) {
    return NextResponse.json({ error: 'Ese archivo no está en el almacén.' }, { status: 409 })
  }

  const rechazo = motivoRechazo(info.contentType ?? '', info.size ?? 0)
  if (rechazo) {
    await service.storage.from(BUCKET).remove([ruta])
    return NextResponse.json({ error: rechazo }, { status: 422 })
  }

  // Con el cliente de la persona: la politica de la base es la ultima
  // palabra sobre si puede colgar un archivo de esa ficha.
  const { data, error } = await supabase
    .from('tr_archivos')
    .insert({
      documento_id,
      path: ruta,
      nombre: nombre.slice(0, 200),
      mime: info.contentType ?? null,
      peso_bytes: info.size ?? null,
      version_etiqueta: version_etiqueta?.trim().slice(0, 60) || null,
      es_pdf_oficial: es_pdf_oficial === true,
      subido_por: quien.userId,
    })
    .select('id, nombre, peso_bytes, mime, version_etiqueta, es_pdf_oficial, created_at')
    .single()

  if (error || !data) {
    await service.storage.from(BUCKET).remove([ruta])
    return NextResponse.json({ error: 'No se pudo guardar el archivo.' }, { status: 403 })
  }

  return NextResponse.json(data)
}
