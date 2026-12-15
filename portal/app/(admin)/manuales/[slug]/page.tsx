import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import { rotuloAudiencia, rotuloEstado } from '@/lib/biblioteca/vocabulario'
import { agruparPartes, cargarManual, minutosDeLectura } from '@/lib/manuales/datos'
import { aTextoPlano, fragmento, plano } from '@/lib/manuales/marcado'
import {
  BTN_PRIMARIO, BTN_SECUNDARIO, CAMPO, FOCO, H1, PASTILLA_BIEN, PASTILLA_CURSO, PASTILLA_MARCA,
  PASTILLA_NEUTRA, SUBTITULO, TARJETA, TARJETA_PLANA, VACIO,
} from '@/lib/estilos/oficina'

export default async function ManualPage({
  params, searchParams,
}: { params: { slug: string }; searchParams: { q?: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  const manual = await cargarManual(params.slug)
  if (!manual) notFound()
  const { ficha, indice } = manual
  // Una ficha que no es pagina no tiene lector: se manda a su ficha.
  if (indice.length === 0) redirect(`/biblioteca/${ficha.slug}`)

  const partes = agruparPartes(indice)
  const primera = indice.find(s => s.palabras > 0) ?? indice[0]
  const q = (searchParams.q ?? '').trim().slice(0, 100)

  // Busqueda: titulo y texto de cada seccion, sin acentos ni mayusculas.
  type Resultado = { slug: string; titulo: string; antes: string; hit: string; despues: string; enTitulo: boolean }
  let resultados: Resultado[] = []
  if (q) {
    const { data } = await createClient()
      .from('tr_secciones').select('slug, titulo, cuerpo').eq('documento_id', ficha.id).order('orden', { ascending: true })
    const clave = plano(q)
    for (const s of data ?? []) {
      const enTitulo = plano(s.titulo as string).includes(clave)
      const texto = aTextoPlano(s.cuerpo as string)
      const f = fragmento(texto, q)
      if (!enTitulo && !f) continue
      resultados.push({ slug: s.slug as string, titulo: s.titulo as string, enTitulo, ...(f ?? { antes: '', hit: '', despues: '' }) })
    }
    resultados = resultados.sort((a, b) => Number(b.enTitulo) - Number(a.enTitulo)).slice(0, 40)
  }

  const tonoAud = ficha.audiencia === 'direccion' ? PASTILLA_MARCA : ficha.audiencia === 'equipo' ? PASTILLA_CURSO : PASTILLA_BIEN

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <Link href={`/biblioteca/${ficha.slug}`} className="text-sm text-gray-ui hover:text-ink">← Ficha en la biblioteca</Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className={H1}>{ficha.titulo}</h1>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className={tonoAud}>{rotuloAudiencia(ficha.audiencia)}</span>
            <span className={ficha.estado === 'vigente' ? PASTILLA_BIEN : PASTILLA_NEUTRA}>{rotuloEstado(ficha.estado)}</span>
          </div>
          {ficha.resumen && <p className={`${SUBTITULO} max-w-2xl leading-relaxed`}>{ficha.resumen}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/manuales/${ficha.slug}/${primera.slug}`} className={BTN_PRIMARIO}>Empezar a leer</Link>
          <Link href={`/manuales/${ficha.slug}/imprimir`} className={BTN_SECUNDARIO}>Imprimir o guardar PDF</Link>
        </div>
      </div>

      <form action={`/manuales/${ficha.slug}`} method="get" className="mt-6 flex gap-2" role="search">
        <input name="q" defaultValue={q} type="search" className={CAMPO}
          placeholder="Buscar en el manual: una dinámica, un formato, una palabra" aria-label="Buscar en el manual" />
        <button type="submit" className={BTN_SECUNDARIO}>Buscar</button>
      </form>

      {q ? (
        <section className="mt-6" aria-label={`Resultados para ${q}`}>
          <h2 className="text-sm font-semibold text-ink mb-3">
            Resultados para «{q}» <span className="text-gray-ui font-normal">· {resultados.length}</span>
            <Link href={`/manuales/${ficha.slug}`} className="ml-3 text-xs font-normal text-gray-ui hover:text-ink">Quitar búsqueda</Link>
          </h2>
          {resultados.length === 0 ? (
            <div className={VACIO}>Nada coincide con esa búsqueda.</div>
          ) : (
            <ul className={`${TARJETA_PLANA} divide-y divide-line`}>
              {resultados.map(r => (
                <li key={r.slug}>
                  <Link href={`/manuales/${ficha.slug}/${r.slug}`} className={`block px-5 py-4 hover:bg-paper-2 transition-colors ${FOCO}`}>
                    <span className="text-sm font-medium text-ink">{r.titulo}</span>
                    {r.hit && (
                      <span className="mt-1 block text-sm text-gray-ui leading-relaxed">
                        {r.antes}<mark className="bg-dom/15 text-ink rounded px-0.5">{r.hit}</mark>{r.despues}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {partes.map((g, i) => (
            <section key={g.parte?.id ?? `sin-parte-${i}`} className={`${TARJETA} p-5`}>
              {g.parte ? (
                <h2 className="text-sm font-semibold text-ink">
                  <Link href={`/manuales/${ficha.slug}/${g.parte.slug}`} className={`hover:text-dom ${FOCO} rounded`}>{g.parte.titulo}</Link>
                </h2>
              ) : (
                <h2 className="text-sm font-semibold text-ink">Antes de empezar</h2>
              )}
              <ul className="mt-3 space-y-0.5">
                {g.capitulos.map(c => (
                  <li key={c.id}>
                    <Link href={`/manuales/${ficha.slug}/${c.slug}`}
                      className={`flex items-baseline justify-between gap-3 rounded-md px-2 py-2 -mx-2 text-sm text-ink hover:bg-paper-2 min-h-toque ${FOCO}`}>
                      <span className="flex items-center">
                        {c.color && <span aria-hidden className="mr-2 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: `#${c.color}` }} />}
                        {c.titulo}
                      </span>
                      {c.palabras > 0 && <span className="text-xs text-gray-ui whitespace-nowrap tabular-nums">{minutosDeLectura(c.palabras)} min</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
