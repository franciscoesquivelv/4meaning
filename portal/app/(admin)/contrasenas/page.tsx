import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { puedeEscribir, quienEs } from '@/lib/biblioteca/acceso'
import { hayClave } from '@/lib/contrasenas/cifrado'
import {
  CATEGORIAS, rotuloAudienciaContrasena, rotuloCategoria,
  type FichaContrasena, type IdAudienciaContrasena, type IdCategoria,
} from '@/lib/contrasenas/vocabulario'
import {
  AVISO, AVISO_TEXTO, BTN_PRIMARIO, BTN_SECUNDARIO, BTN_FILA, CAMPO, EXPLICATIVO, EXPLICATIVO_TEXTO,
  FOCO, H1, PASTILLA_CURSO, PASTILLA_MARCA, PASTILLA_NEUTRA, SUBTITULO, TARJETA, TARJETA_PLANA, VACIO,
} from '@/lib/estilos/oficina'
import { CopiarTexto, Revelar } from './Revelar'
import BorrarContrasena from './BorrarContrasena'
import { borrarContrasena } from './actions'

const plano = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })

type FilaBase = {
  id: string; nombre: string; categoria: IdCategoria; url: string | null; usuario: string | null
  nota: string | null; audiencia: IdAudienciaContrasena; secreto_cambiado_at: string
  notas_secretas: string | null
}

export default async function ContrasenasPage({
  searchParams,
}: { searchParams: { categoria?: string; q?: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  // Se piden las columnas cifradas SOLO para saber si hay notas. Se descartan
  // aqui mismo: a la pantalla llega una forma sin ellas.
  const { data, error } = await createClient()
    .from('tr_contrasenas')
    .select('id, nombre, categoria, url, usuario, nota, audiencia, secreto_cambiado_at, notas_secretas')
    .order('nombre', { ascending: true })

  if (error) {
    const sinTabla = error.code === '42P01' || error.code === 'PGRST205' || /tr_contrasenas/.test(error.message)
    return (
      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className={`${TARJETA} p-6`}>
          <h1 className="text-lg font-semibold text-ink">
            {sinTabla ? 'Las contraseñas todavía no están activadas' : 'No se pudieron cargar las contraseñas'}
          </h1>
          <p className="text-sm text-ink mt-2 leading-relaxed">
            {sinTabla
              ? 'Falta ejecutar en Supabase el archivo 20261215_1000_contrasenas.sql. Crea la tabla y los permisos.'
              : 'Intentar de nuevo en un momento.'}
          </p>
        </div>
      </div>
    )
  }

  const todas: FichaContrasena[] = ((data ?? []) as FilaBase[]).map(f => ({
    id: f.id, nombre: f.nombre, categoria: f.categoria, url: f.url, usuario: f.usuario, nota: f.nota,
    audiencia: f.audiencia, tieneNotasSecretas: Boolean(f.notas_secretas), secretoCambiadoAt: f.secreto_cambiado_at,
  }))

  const q = (searchParams.q ?? '').trim()
  const vista = searchParams.categoria ?? ''
  const cuenta = (id: string) => todas.filter(f => f.categoria === id).length

  let lista: FichaContrasena[]
  let titulo: string
  if (q) {
    const clave = plano(q)
    lista = todas.filter(f => plano(`${f.nombre} ${f.usuario ?? ''} ${f.url ?? ''} ${f.nota ?? ''}`).includes(clave))
    titulo = `Resultados para «${q}»`
  } else if (CATEGORIAS.some(c => c.id === vista)) {
    lista = todas.filter(f => f.categoria === vista)
    titulo = rotuloCategoria(vista)
  } else {
    lista = todas
    titulo = 'Todas'
  }

  const entrada = (activa: boolean) =>
    `flex items-center justify-between gap-3 rounded-md px-3 py-2 text-sm min-h-toque lg:min-h-0 whitespace-nowrap ${FOCO} ` +
    (activa ? 'bg-dom/10 text-dom font-medium' : 'text-gray-ui hover:text-ink hover:bg-ink/5')

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={H1}>Contraseñas</h1>
          <p className={SUBTITULO}>
            Accesos de Trascendencia y de la casa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {quien.nivel === 'direccion' && <Link href="/contrasenas/accesos" className={BTN_SECUNDARIO}>Quién las ha visto</Link>}
          <Link href="/contrasenas/nueva" className={BTN_PRIMARIO}>+ Nueva</Link>
        </div>
      </div>

      {!hayClave() && (
        <div className={`${AVISO} mt-5`} role="alert">
          <p className={AVISO_TEXTO}>
            <strong>Falta la clave de cifrado en el servidor.</strong> Mientras no esté puesta no se pueden guardar ni ver contraseñas.
          </p>
        </div>
      )}

      <div className={`${EXPLICATIVO} mt-5`}>
        <p className={EXPLICATIVO_TEXTO}>
          Se guardan cifradas. Cada vez que alguien ve o copia una, queda registrado quién, cuándo y cuál. La lista no las muestra: se piden una a una y se ocultan a los 30 segundos.
        </p>
      </div>

      <form action="/contrasenas" method="get" className="mt-6 flex gap-2" role="search">
        <input name="q" defaultValue={q} type="search" className={CAMPO}
          placeholder="Buscar por nombre, usuario o dirección" aria-label="Buscar contraseñas" />
        <button type="submit" className={BTN_SECUNDARIO}>Buscar</button>
      </form>

      <div className="mt-6 grid gap-6 lg:grid-cols-[210px_1fr]">
        <nav aria-label="Categorías" className="flex flex-wrap gap-1 lg:flex-col lg:flex-nowrap lg:sticky lg:top-20 lg:self-start">
          <Link href="/contrasenas" className={entrada(!q && !vista)}>
            <span>Todas</span><span className="text-xs tabular-nums">{todas.length}</span>
          </Link>
          {CATEGORIAS.map(c => (
            <Link key={c.id} href={`/contrasenas?categoria=${c.id}`} className={entrada(!q && vista === c.id)}>
              <span>{c.rotulo}</span><span className="text-xs tabular-nums">{cuenta(c.id)}</span>
            </Link>
          ))}
        </nav>

        <section aria-label={titulo}>
          <h2 className="text-sm font-semibold text-ink mb-3">
            {titulo} <span className="text-gray-ui font-normal">· {lista.length}</span>
          </h2>

          {lista.length === 0 ? (
            <div className={VACIO}>
              {todas.length === 0
                ? 'Todavía no hay contraseñas guardadas.'
                : q ? 'Nada coincide con esa búsqueda.' : 'No hay contraseñas en esta categoría.'}
            </div>
          ) : (
            <ul className={`${TARJETA_PLANA} divide-y divide-line`}>
              {lista.map(f => (
                <li key={f.id} className="px-5 py-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1 basis-64">
                      <p className="text-sm font-medium text-ink break-words">{f.nombre}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className={PASTILLA_NEUTRA}>{rotuloCategoria(f.categoria)}</span>
                        <span className={f.audiencia === 'direccion' ? PASTILLA_MARCA : PASTILLA_CURSO}>
                          {rotuloAudienciaContrasena(f.audiencia)}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {puedeEscribir(quien.nivel, f.audiencia) && (
                        <Link href={`/contrasenas/${f.id}/editar`} className={BTN_FILA}>Editar</Link>
                      )}
                      {quien.nivel === 'direccion' && (
                        <BorrarContrasena accion={borrarContrasena.bind(null, f.id)} nombre={f.nombre} />
                      )}
                    </div>
                  </div>

                  <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    {f.usuario && (
                      <div className="flex flex-wrap items-center gap-2">
                        <dt className="text-xs text-gray-ui">Usuario</dt>
                        <dd className="text-ink break-all">{f.usuario}</dd>
                        <CopiarTexto texto={f.usuario} rotulo="usuario" />
                      </div>
                    )}
                    {f.url && (
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <dt className="text-xs text-gray-ui">Entrar</dt>
                        <dd className="min-w-0">
                          <a href={f.url} target="_blank" rel="noopener noreferrer" className={`text-dom hover:underline break-all ${FOCO} rounded`}>
                            {f.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                          </a>
                        </dd>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <dt className="text-xs text-gray-ui">Contraseña cambiada</dt>
                      <dd className="text-ink">{fecha(f.secretoCambiadoAt)}</dd>
                    </div>
                  </dl>

                  {f.nota && <p className="text-xs text-gray-ui whitespace-pre-line">{f.nota}</p>}

                  <Revelar id={f.id} campo="secreto" rotulo="contraseña" />
                  {f.tieneNotasSecretas && <Revelar id={f.id} campo="notas" rotulo="notas secretas" />}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
