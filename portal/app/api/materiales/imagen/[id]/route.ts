import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { BUCKET, VIDA_FIRMADA_SEGUNDOS, servicio } from '@/lib/biblioteca/acceso'

// Imagenes de las paginas que se liberan a las parejas. Igual que la ruta de
// los manuales, no deja rastro: son contenido de la pagina, no un documento
// que se abre. La fila solo aparece en la vista si la pagina esta liberada al
// evento de la pareja; si no, 404.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  const no = () => NextResponse.json({ error: 'No encontrado.' }, { status: 404 })
  if (!UUID.test(params.id)) return no()

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return no()

  const { data: visible } = await supabase
    .from('materiales_pareja_archivos')
    .select('id')
    .eq('id', params.id)
    .eq('de_pagina', true)
    .maybeSingle()
  if (!visible) return no()

  const admin = servicio()
  const { data: archivo } = await admin.from('tr_archivos').select('path').eq('id', visible.id).maybeSingle()
  if (!archivo) return no()

  const { data: firmada, error } = await admin.storage.from(BUCKET).createSignedUrl(archivo.path, VIDA_FIRMADA_SEGUNDOS)
  if (error || !firmada) return NextResponse.json({ error: 'No se pudo abrir la imagen.' }, { status: 500 })

  const r = NextResponse.redirect(firmada.signedUrl, 307)
  r.headers.set('Cache-Control', `private, max-age=${VIDA_FIRMADA_SEGUNDOS - 60}`)
  return r
}
