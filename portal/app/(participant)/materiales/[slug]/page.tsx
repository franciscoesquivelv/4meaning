import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { parsear } from '@/lib/manuales/marcado'
import { Marcado } from '@/components/manuales/Marcado'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

function tamano(bytes: number | null) {
  if (!bytes) return ''
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export default async function MaterialPage({ params }: { params: { slug: string } }) {
  if (!SLUG.test(params.slug)) notFound()
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: material } = await supabase
    .from('materiales_pareja')
    .select('id, titulo, resumen, forma')
    .eq('slug', params.slug)
    .maybeSingle()
  if (!material) notFound()

  const [{ data: archivos }, { data: secciones }] = await Promise.all([
    supabase
      .from('materiales_pareja_archivos')
      .select('id, nombre, mime, peso_bytes, version_etiqueta, de_pagina')
      .eq('documento_id', material.id)
      .order('created_at'),
    material.forma === 'pagina'
      ? supabase
          .from('materiales_pareja_secciones')
          .select('id, orden, nivel, titulo, cuerpo')
          .eq('documento_id', material.id)
          .order('orden')
      : Promise.resolve({ data: [] as { id: string; orden: number; nivel: number; titulo: string; cuerpo: string }[] }),
  ])

  const descargables = (archivos ?? []).filter(a => !a.de_pagina)
  const imagenes: Record<string, string> = {}
  for (const a of archivos ?? []) if (a.de_pagina) imagenes[(a.nombre as string).replace(/\.[^.]+$/, '')] = a.id as string
  const imagen = (clave: string) => (imagenes[clave] ? `/api/materiales/imagen/${imagenes[clave]}` : null)

  return (
    <div className="px-5 pt-6 pb-4">
      <Link href="/materiales" className="text-sm text-gray-ui hover:text-ink">← Materiales</Link>
      <h1 className="text-xl font-bold text-ink mt-3 mb-1">{material.titulo}</h1>
      {material.resumen && <p className="text-sm text-gray-ui leading-relaxed mb-6">{material.resumen}</p>}

      {descargables.length > 0 && (
        <div className="space-y-3 mb-8">
          {descargables.map(a => (
            <div key={a.id} className="bg-white border border-line rounded-xl p-4">
              <p className="text-[15px] text-ink font-medium break-words">{a.nombre}</p>
              <p className="text-xs text-gray-ui mt-0.5">
                {[a.version_etiqueta, tamano(a.peso_bytes as number | null)].filter(Boolean).join(' · ')}
              </p>
              <div className="flex gap-2 mt-3">
                <a
                  href={`/api/materiales/archivos/${a.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 bg-wine text-paper text-sm font-semibold rounded-xl hover:bg-wine-2 transition-all"
                >
                  Abrir
                </a>
                <a
                  href={`/api/materiales/archivos/${a.id}?descargar=1`}
                  className="px-4 py-2.5 border border-line text-ink text-sm font-medium rounded-xl hover:border-wine/40 transition-colors"
                >
                  Descargar
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {(secciones ?? []).map(s => (
        <section key={s.id} className="mb-8">
          <Marcado bloques={parsear(s.cuerpo as string).bloques} imagen={imagen} />
        </section>
      ))}

      {descargables.length === 0 && !(secciones ?? []).length && (
        <p className="text-sm text-gray-ui">Este material todavía no tiene contenido.</p>
      )}
    </div>
  )
}
