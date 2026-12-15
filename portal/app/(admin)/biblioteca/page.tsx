import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import {
  MOMENTOS, rotuloAudiencia, rotuloEstado, rotuloForma, rotuloSensible,
  type Ficha,
} from '@/lib/biblioteca/vocabulario'
import {
  AVISO, AVISO_TEXTO, BTN_PRIMARIO, BTN_SECUNDARIO, CAMPO, H1, PASTILLA_ALERTA,
  PASTILLA_BIEN, PASTILLA_CURSO, PASTILLA_MARCA, PASTILLA_NEUTRA, SUBTITULO,
  TARJETA, TARJETA_PLANA, VACIO, FOCO,
} from '@/lib/estilos/oficina'

type Fila = Pick<Ficha, 'id' | 'slug' | 'titulo' | 'resumen' | 'tipo' | 'momento' | 'forma' | 'audiencia' | 'estado' | 'sensible'>
  & { tr_archivos: { id: string }[] }

// Comparar sin acentos ni mayusculas: "guion" encuentra "Guión".
const plano = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const tonoAudiencia = (a: string) =>
  a === 'direccion' ? PASTILLA_MARCA : a === 'equipo' ? PASTILLA_CURSO : PASTILLA_BIEN
const tonoEstado = (e: string) =>
  e === 'vigente' ? PASTILLA_BIEN : e === 'historico' ? PASTILLA_NEUTRA : PASTILLA_CURSO

export default async function BibliotecaPage({
  searchParams,
}: { searchParams: { momento?: string; q?: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  const { data, error } = await createClient()
    .from('tr_documentos')
    .select('id, slug, titulo, resumen, tipo, momento, forma, audiencia, estado, sensible, tr_archivos(id)')
    .order('orden', { ascending: true })
    .order('titulo', { ascending: true })

  // La migracion la corre Francisco a mano. Mientras no este corrida, la
  // pantalla lo dice en vez de romperse.
  if (error) {
    const sinTabla = error.code === '42P01' || error.code === 'PGRST205' || /tr_documentos/.test(error.message)
    return (
      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className={`${TARJETA} p-6`}>
          <h1 className="text-lg font-semibold text-ink">
            {sinTabla ? 'La biblioteca todavía no está activada' : 'No se pudo cargar la biblioteca'}
          </h1>
          <p className="text-sm text-ink mt-2 leading-relaxed">
            {sinTabla
              ? 'Falta correr en Supabase el archivo 20261215_0900_biblioteca_trascendencia.sql. Es el que crea las tablas y los permisos.'
              : 'Intenta de nuevo en un momento.'}
          </p>
        </div>
      </div>
    )
  }

  const todas = (data ?? []) as unknown as Fila[]
  const q = (searchParams.q ?? '').trim()
  const vista = searchParams.momento ?? ''

  const vigentes = todas.filter(f => f.estado !== 'historico')
  const archivo = todas.filter(f => f.estado === 'historico')
  const porMomento = (id: string) => vigentes.filter(f => f.momento === id).length

  let lista: Fila[]
  let titulo: string
  if (q) {
    const clave = plano(q)
    lista = todas.filter(f => plano(`${f.titulo} ${f.resumen ?? ''} ${f.tipo ?? ''}`).includes(clave))
    titulo = `Resultados para «${q}»`
  } else if (vista === 'archivo') {
    lista = archivo
    titulo = 'Archivo'
  } else if (MOMENTOS.some(m => m.id === vista)) {
    lista = vigentes.filter(f => f.momento === vista)
    titulo = MOMENTOS.find(m => m.id === vista)!.rotulo
  } else {
    lista = vigentes
    titulo = 'Todo lo vigente'
  }

  const entrada = (activa: boolean) =>
    `flex items-center justify-between gap-3 rounded-md px-3 py-2 text-sm min-h-toque lg:min-h-0 whitespace-nowrap ${FOCO} ` +
    (activa ? 'bg-dom/10 text-dom font-medium' : 'text-gray-ui hover:text-ink hover:bg-ink/5')

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={H1}>Biblioteca</h1>
          <p className={SUBTITULO}>
            Todo lo que existe de Trascendencia, en un solo lugar. Cada pieza dice qué es, para cuándo, quién la ve y si sigue vigente.
          </p>
        </div>
        <Link href="/biblioteca/nuevo" className={BTN_PRIMARIO}>+ Nueva ficha</Link>
      </div>

      <form action="/biblioteca" method="get" className="mt-6 flex gap-2" role="search">
        <input
          name="q" defaultValue={q} type="search" className={CAMPO}
          placeholder="Buscar por título, resumen o tipo" aria-label="Buscar en la biblioteca"
        />
        <button type="submit" className={BTN_SECUNDARIO}>Buscar</button>
      </form>

      <div className="mt-6 grid gap-6 lg:grid-cols-[210px_1fr]">
        <nav aria-label="Momentos" className="flex flex-wrap gap-1 lg:flex-col lg:flex-nowrap lg:sticky lg:top-20 lg:self-start">
          <Link href="/biblioteca" className={entrada(!q && !vista)}>
            <span>Todo</span><span className="text-xs tabular-nums">{vigentes.length}</span>
          </Link>
          {MOMENTOS.map(m => (
            <Link key={m.id} href={`/biblioteca?momento=${m.id}`} className={entrada(!q && vista === m.id)}>
              <span>{m.rotulo}</span><span className="text-xs tabular-nums">{porMomento(m.id)}</span>
            </Link>
          ))}
          <Link href="/biblioteca?momento=archivo" className={entrada(!q && vista === 'archivo')}>
            <span>Archivo</span><span className="text-xs tabular-nums">{archivo.length}</span>
          </Link>
        </nav>

        <section aria-label={titulo}>
          <h2 className="text-sm font-semibold text-ink mb-3">
            {titulo} <span className="text-gray-ui font-normal">· {lista.length}</span>
          </h2>

          {lista.length === 0 ? (
            <div className={VACIO}>
              {todas.length === 0
                ? 'La biblioteca está vacía. Crea la primera ficha, o pide que se cargue el catálogo.'
                : q ? 'Nada coincide con esa búsqueda.' : 'No hay fichas en esta vista.'}
            </div>
          ) : (
            <ul className={`${TARJETA_PLANA} divide-y divide-line`}>
              {lista.map(f => {
                const archivos = f.tr_archivos ?? []
                return (
                  <li key={f.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 hover:bg-paper-2 transition-colors">
                    <div className="min-w-0 flex-1 basis-64">
                      <Link href={`/biblioteca/${f.slug}`} className={`text-sm font-medium text-ink hover:text-dom ${FOCO} rounded`}>
                        {f.titulo}
                      </Link>
                      <p className="text-xs text-gray-ui mt-0.5">
                        {[f.tipo, rotuloForma(f.forma), archivos.length > 0 ? `${archivos.length} ${archivos.length === 1 ? 'archivo' : 'archivos'}` : null]
                          .filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {f.sensible.length > 0 && (
                        <span className={PASTILLA_ALERTA} title={f.sensible.map(rotuloSensible).join(', ')}>Sensible</span>
                      )}
                      <span className={tonoAudiencia(f.audiencia)}>{rotuloAudiencia(f.audiencia)}</span>
                      <span className={tonoEstado(f.estado)}>{rotuloEstado(f.estado)}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
