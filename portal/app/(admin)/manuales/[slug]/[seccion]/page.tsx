import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import {
  agruparPartes, cargarManual, imagenesDe, minutosDeLectura, parteDe, rutaImagen,
} from '@/lib/manuales/datos'
import { parsear } from '@/lib/manuales/marcado'
import { Marcado } from '@/components/manuales/Marcado'
import { BTN_SECUNDARIO, FOCO, H1, TARJETA } from '@/lib/estilos/oficina'
import IndiceLateral from '../../IndiceLateral'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

export default async function SeccionPage({ params }: { params: { slug: string; seccion: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  if (!SLUG.test(params.seccion)) notFound()

  const manual = await cargarManual(params.slug)
  if (!manual) notFound()
  const { ficha, indice } = manual

  const idx = indice.findIndex(s => s.slug === params.seccion)
  if (idx < 0) notFound()
  const meta = indice[idx]

  const { data: seccion } = await createClient()
    .from('tr_secciones').select('cuerpo').eq('id', meta.id).maybeSingle()
  if (!seccion) notFound()

  const { bloques } = parsear(seccion.cuerpo as string)
  const imagenes = await imagenesDe(ficha.id)
  const imagen = (clave: string) => (imagenes[clave] ? rutaImagen(imagenes[clave]) : null)

  const partes = agruparPartes(indice)
  const parte = parteDe(indice, meta.id)
  const anterior = idx > 0 ? indice[idx - 1] : null
  const siguiente = idx < indice.length - 1 ? indice[idx + 1] : null
  const capitulosDeLaParte = meta.nivel === 1 ? (partes.find(g => g.parte?.id === meta.id)?.capitulos ?? []) : []

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <Link href={`/manuales/${ficha.slug}`} className="text-sm text-gray-ui hover:text-ink print:hidden">← {ficha.titulo}</Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="print:hidden">
          <details className="lg:hidden rounded-marca border border-line bg-paper">
            <summary className={`px-4 min-h-toque flex items-center text-sm font-medium text-ink cursor-pointer ${FOCO} rounded-marca`}>
              Índice del manual
            </summary>
            <div className="px-2 pb-3">
              <IndiceLateral partes={partes} slugManual={ficha.slug} actual={meta.slug} />
            </div>
          </details>
          <nav aria-label="Índice del manual" className="hidden lg:block lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <IndiceLateral partes={partes} slugManual={ficha.slug} actual={meta.slug} />
          </nav>
        </aside>

        <article className="min-w-0 max-w-3xl">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              {parte && <p className="text-xs font-semibold uppercase tracking-wider text-gray-ui">{parte.titulo}</p>}
              <h1 className={`${H1} mt-1 flex items-center`}>
                {meta.color && <span aria-hidden className="mr-3 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: `#${meta.color}` }} />}
                {meta.titulo}
              </h1>
              {meta.palabras > 0 && (
                <p className="mt-1 text-xs text-gray-ui">{minutosDeLectura(meta.palabras)} min de lectura</p>
              )}
            </div>
            {quien.nivel === 'direccion' && (
              <Link href={`/manuales/${ficha.slug}/${meta.slug}/editar`} className={`${BTN_SECUNDARIO} print:hidden`}>Editar esta sección</Link>
            )}
          </div>

          <div className="mt-6">
            {bloques.length === 0 && capitulosDeLaParte.length === 0 && (
              <p className="text-sm text-gray-ui">Esta sección todavía no tiene texto.</p>
            )}
            <Marcado bloques={bloques} imagen={imagen} />
            {capitulosDeLaParte.length > 0 && (
              <ul className={`${TARJETA} divide-y divide-line`}>
                {capitulosDeLaParte.map(c => (
                  <li key={c.id}>
                    <Link href={`/manuales/${ficha.slug}/${c.slug}`} className={`flex items-center justify-between gap-3 px-5 py-3 min-h-toque text-sm text-ink hover:bg-paper-2 ${FOCO}`}>
                      <span>{c.titulo}</span>
                      {c.palabras > 0 && <span className="text-xs text-gray-ui tabular-nums">{minutosDeLectura(c.palabras)} min</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <nav aria-label="Anterior y siguiente" className="mt-12 grid gap-3 sm:grid-cols-2 print:hidden">
            {anterior ? (
              <Link href={`/manuales/${ficha.slug}/${anterior.slug}`} rel="prev" className={`${TARJETA} px-4 py-3 hover:bg-paper-2 ${FOCO}`}>
                <span className="block text-xs text-gray-ui">Anterior</span>
                <span className="block text-sm font-medium text-ink">{anterior.titulo}</span>
              </Link>
            ) : <span />}
            {siguiente ? (
              <Link href={`/manuales/${ficha.slug}/${siguiente.slug}`} rel="next" className={`${TARJETA} px-4 py-3 hover:bg-paper-2 sm:text-right ${FOCO}`}>
                <span className="block text-xs text-gray-ui">Siguiente</span>
                <span className="block text-sm font-medium text-ink">{siguiente.titulo}</span>
              </Link>
            ) : <span />}
          </nav>
        </article>
      </div>
    </div>
  )
}
