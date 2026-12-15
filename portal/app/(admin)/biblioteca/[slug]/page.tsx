import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { puedeEscribir, quienEs } from '@/lib/biblioteca/acceso'
import {
  pesoLegible, rotuloAudiencia, rotuloEstado, rotuloForma, rotuloMomento,
  rotuloSensible, type Archivo, type Ficha,
} from '@/lib/biblioteca/vocabulario'
import {
  AVISO, AVISO_TEXTO, BTN_FILA, BTN_PRIMARIO, BTN_SECUNDARIO, EXPLICATIVO, EXPLICATIVO_TEXTO,
  ETIQUETA, H1, H2, PASTILLA_BIEN, PASTILLA_CURSO, PASTILLA_MARCA, PASTILLA_NEUTRA,
  TARJETA, VACIO,
} from '@/lib/estilos/oficina'
import SubirArchivo from '../SubirArchivo'
import { BorrarFicha, QuitarArchivo } from '../AccionesArchivo'
import { borrarFicha } from '../actions'

const fecha = (iso: string | null) =>
  iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) : null

const ENMANUAL: Record<string, string> = { si: 'Sí', parcial: 'En parte', no: 'No' }

export default async function FichaPage({ params }: { params: { slug: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  const supabase = createClient()
  const { data } = await supabase.from('tr_documentos').select('*').eq('slug', params.slug).maybeSingle()
  // Si la base no la deja ver, no aparece: es el mismo 404 que una ficha que no existe.
  if (!data) notFound()
  const ficha = data as Ficha

  const { data: archivosData } = await supabase
    .from('tr_archivos')
    .select('id, documento_id, nombre, mime, peso_bytes, version_etiqueta, es_pdf_oficial, created_at')
    .eq('documento_id', ficha.id)
    .order('es_pdf_oficial', { ascending: false })
    .order('created_at', { ascending: false })
  const archivos = (archivosData ?? []) as Archivo[]

  // Si la ficha es una pagina con secciones, se ofrece leerla en el portal. Si
  // la tabla de secciones todavia no existe, simplemente no se ofrece.
  const { count: secciones } = await supabase
    .from('tr_secciones').select('id', { count: 'exact' }).eq('documento_id', ficha.id).limit(1)

  const escribe = puedeEscribir(quien.nivel, ficha.audiencia)
  const tonoAud = ficha.audiencia === 'direccion' ? PASTILLA_MARCA : ficha.audiencia === 'equipo' ? PASTILLA_CURSO : PASTILLA_BIEN
  const tonoEst = ficha.estado === 'vigente' ? PASTILLA_BIEN : ficha.estado === 'historico' ? PASTILLA_NEUTRA : PASTILLA_CURSO

  const datos: [string, string | null][] = [
    ['Momento', rotuloMomento(ficha.momento)],
    ['Forma', rotuloForma(ficha.forma)],
    ['Tipo', ficha.tipo],
    ['Fecha del documento', fecha(ficha.fecha_documento)],
    ['En el manual vigente', ficha.en_manual ? ENMANUAL[ficha.en_manual] : null],
    ['Dónde está el original', ficha.ubicacion_original],
  ]

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      <Link href="/biblioteca" className="text-sm text-gray-ui hover:text-ink">← Biblioteca</Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className={H1}>{ficha.titulo}</h1>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className={tonoAud}>{rotuloAudiencia(ficha.audiencia)}</span>
            <span className={tonoEst}>{rotuloEstado(ficha.estado)}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(secciones ?? 0) > 0 && <Link href={`/manuales/${ficha.slug}`} className={BTN_PRIMARIO}>Leer en el portal</Link>}
          {escribe && <Link href={`/biblioteca/${ficha.slug}/editar`} className={BTN_SECUNDARIO}>Editar ficha</Link>}
          {quien.nivel === 'direccion' && (
            <BorrarFicha accion={borrarFicha.bind(null, ficha.id)} titulo={ficha.titulo} />
          )}
        </div>
      </div>

      {ficha.resumen && <p className="text-sm text-ink leading-relaxed mt-5 max-w-2xl">{ficha.resumen}</p>}

      {ficha.sensible.length > 0 && (
        <div className={`${AVISO} mt-5`}>
          <p className={AVISO_TEXTO}>
            <strong>Contiene:</strong> {ficha.sensible.map(rotuloSensible).join(', ').toLowerCase()}. Se comparte solo con quien lo necesita, y no va a ningún lugar público.
          </p>
        </div>
      )}

      {ficha.forma === 'dato' && (
        <div className={`${EXPLICATIVO} mt-5`}>
          <p className={EXPLICATIVO_TEXTO}>
            Estos datos no se guardan como documento. Están en su propia tabla del portal, con permisos por persona. La ficha solo indica dónde.
          </p>
        </div>
      )}

      <dl className={`${TARJETA} mt-6 divide-y divide-line`}>
        {datos.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="px-5 py-3 grid gap-1 sm:grid-cols-[200px_1fr]">
            <dt className={ETIQUETA}>{k}</dt>
            <dd className="text-sm text-ink">{v}</dd>
          </div>
        ))}
        {ficha.nota && (
          <div className="px-5 py-3 grid gap-1 sm:grid-cols-[200px_1fr]">
            <dt className={ETIQUETA}>Nota</dt>
            <dd className="text-sm text-ink whitespace-pre-line">{ficha.nota}</dd>
          </div>
        )}
      </dl>

      <h2 className={`${H2} mt-8 mb-3`}>Archivos</h2>
      {archivos.length === 0 ? (
        <div className={VACIO}>
          Esta ficha no tiene archivo en el portal. Arriba se indica dónde está el original.
        </div>
      ) : (
        <ul className={`${TARJETA} divide-y divide-line`}>
          {archivos.map(a => (
            <li key={a.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-sm font-medium text-ink break-words">{a.nombre}</p>
                <p className="text-xs text-gray-ui mt-0.5">
                  {[a.version_etiqueta, pesoLegible(a.peso_bytes), fecha(a.created_at)].filter(Boolean).join(' · ')}
                  {a.es_pdf_oficial && <span className={`${PASTILLA_MARCA} ml-2`}>PDF oficial</span>}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a href={`/api/biblioteca/archivos/${a.id}`} target="_blank" rel="noopener" className={BTN_FILA}>Abrir</a>
                <a href={`/api/biblioteca/archivos/${a.id}?descargar=1`} className={BTN_FILA}>Descargar</a>
                {escribe && <QuitarArchivo id={a.id} nombre={a.nombre} />}
              </div>
            </li>
          ))}
        </ul>
      )}

      {escribe ? (
        <div className={`${TARJETA} p-5 mt-4`}>
          <h3 className="text-sm font-semibold text-ink mb-3">Subir un archivo</h3>
          <SubirArchivo documentoId={ficha.id} />
        </div>
      ) : (
        <p className="text-xs text-gray-ui mt-3">Esta ficha solo la modifica Dirección.</p>
      )}
    </div>
  )
}
