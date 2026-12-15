import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import { agruparPartes, cargarManual, imagenesDe, rutaImagen } from '@/lib/manuales/datos'
import { parsear } from '@/lib/manuales/marcado'
import { Marcado } from '@/components/manuales/Marcado'
import ImprimirBoton from './ImprimirBoton'

// El manual entero, en una sola pagina larga que se imprime en tamano carta o
// se guarda como PDF desde el navegador. La barra del portal se oculta al
// imprimir. Cada parte empieza en hoja nueva; los capitulos largos tambien.

export default async function ImprimirManual({ params }: { params: { slug: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  const manual = await cargarManual(params.slug)
  if (!manual) notFound()
  const { ficha, indice } = manual
  if (indice.length === 0) redirect(`/biblioteca/${ficha.slug}`)

  const { data } = await createClient()
    .from('tr_secciones').select('id, cuerpo').eq('documento_id', ficha.id)
  const cuerpos = new Map((data ?? []).map(s => [s.id as string, s.cuerpo as string]))
  const imagenes = await imagenesDe(ficha.id)
  const imagen = (clave: string) => (imagenes[clave] ? rutaImagen(imagenes[clave]) : null)
  const partes = agruparPartes(indice)
  const fechaCruda = ficha.fecha_documento
    ? new Date(ficha.fecha_documento + 'T12:00:00').toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })
    : null
  const fecha = fechaCruda ? fechaCruda.charAt(0).toUpperCase() + fechaCruda.slice(1) : null

  return (
    <div className="manual-impreso">
      {/* Pagina carta, margenes de 0.75 in, numero de pagina abajo. El cuerpo se
          reduce a 13.5px al imprimir: todo el texto del lector se mide en rem, y
          esto lo lleva a un tamano de papel (cuerpo de unos 10 pt). */}
      <style>{`
        @page { size: letter portrait; margin: 0.8in 0.75in 0.9in; @bottom-center { content: counter(page); font-size: 9pt; } }
        @media print {
          html { font-size: 13.5px; }
          body, main { background: white !important; }
          .manual-impreso h2, .manual-impreso h3, .manual-impreso h4 { break-after: avoid; }
          .manual-impreso aside, .manual-impreso tr, .manual-impreso img { break-inside: avoid; }
          .manual-impreso .salto { break-before: page; }
        }
      `}</style>

      <div className="print:hidden max-w-3xl mx-auto px-6 pt-8 pb-4">
        <Link href={`/manuales/${ficha.slug}`} className="text-sm text-gray-ui hover:text-ink">← {ficha.titulo}</Link>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ImprimirBoton />
          <p className="text-sm text-gray-ui max-w-md">
            En el cuadro de impresión, elegir tamaño Carta y márgenes predeterminados. Para guardar el PDF, elegir «Guardar como PDF» como destino.
          </p>
        </div>
      </div>

      <article className="max-w-3xl mx-auto px-6 print:px-0 pb-16 print:pb-0">
        <header className="min-h-[60vh] print:min-h-[8in] flex flex-col justify-center text-center">
          <p className="text-xs font-semibold uppercase tracking-cejilla text-gray-ui">Trascendencia</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-ink">{ficha.titulo}</h1>
          {fecha && <p className="mt-3 text-base text-gray-ui">{fecha}</p>}
          {ficha.audiencia !== 'pareja' && (
            <p className="mt-16 text-sm text-gray-ui">Documento interno y confidencial.</p>
          )}
        </header>

        <section className="salto" aria-label="Contenido">
          <h2 className="text-2xl font-semibold tracking-tight text-ink border-b border-line pb-2">Contenido</h2>
          <ol className="mt-4 space-y-4">
            {partes.map((g, i) => (
              <li key={g.parte?.id ?? `p-${i}`} className="break-inside-avoid">
                <p className="text-sm font-semibold text-ink">{g.parte?.titulo ?? 'Antes de empezar'}</p>
                <ul className="mt-1 text-sm text-gray-ui columns-2 gap-6">
                  {g.capitulos.map(c => <li key={c.id} className="break-inside-avoid py-0.5">{c.titulo}</li>)}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        {indice.map(s => {
          const { bloques } = parsear(cuerpos.get(s.id) ?? '')
          const nuevaHoja = s.nivel === 1 || s.palabras >= 250
          return (
            <section key={s.id} className={nuevaHoja ? 'salto mt-12 print:mt-0' : 'mt-12'} aria-label={s.titulo}>
              {s.nivel === 1 ? (
                <h2 className="text-3xl font-semibold tracking-tight text-ink border-b border-line pb-3">{s.titulo}</h2>
              ) : (
                <h3 className="text-2xl font-semibold tracking-tight text-ink flex items-center">
                  {s.color && <span aria-hidden className="mr-3 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: `#${s.color}` }} />}
                  {s.titulo}
                </h3>
              )}
              <div className="mt-4"><Marcado bloques={bloques} imagen={imagen} /></div>
            </section>
          )
        })}
      </article>
    </div>
  )
}
