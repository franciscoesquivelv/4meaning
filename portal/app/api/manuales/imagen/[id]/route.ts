import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { BUCKET, VIDA_FIRMADA_SEGUNDOS, quienEs, servicio } from '@/lib/biblioteca/acceso'

// Sirve las imagenes de las paginas de un manual. Son contenido de la pagina,
// no un documento que se abre: por eso no dejan rastro (un manual con 40
// graficas dejaria 40 filas cada vez que alguien lo lee).
//
// El bucket es privado. La imagen se lee con el cliente de la persona, asi que
// si las politicas no le dejan ver la ficha, la fila no aparece: 404, no 403.
// Solo se sirven archivos marcados como imagen de pagina.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  const no = () => NextResponse.json({ error: 'No encontrado.' }, { status: 404 })
  if (!UUID.test(params.id)) return no()
  const quien = await quienEs()
  if (!quien) return no()

  const { data: archivo } = await createClient()
    .from('tr_archivos')
    .select('path')
    .eq('id', params.id)
    .eq('de_pagina', true)
    .maybeSingle()
  if (!archivo) return no()

  const { data: firmada, error } = await servicio().storage.from(BUCKET).createSignedUrl(archivo.path, VIDA_FIRMADA_SEGUNDOS)
  if (error || !firmada) return NextResponse.json({ error: 'No se pudo abrir la imagen.' }, { status: 500 })

  const r = NextResponse.redirect(firmada.signedUrl, 307)
  // La URL firmada dura cinco minutos: el navegador la reutiliza un rato y no la comparte.
  r.headers.set('Cache-Control', `private, max-age=${VIDA_FIRMADA_SEGUNDOS - 60}`)
  return r
}
