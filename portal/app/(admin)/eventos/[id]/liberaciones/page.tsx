import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import { rotuloSensible, rotuloMomento, type IdSensible } from '@/lib/biblioteca/vocabulario'
import {
  AVISO, AVISO_TEXTO, H1, PASTILLA_BIEN, PASTILLA_NEUTRA, SUBTITULO, TARJETA, VACIO, FOCO,
} from '@/lib/estilos/oficina'
import BotonLiberacion from './BotonLiberacion'

// Lo que ninguna ficha puede llevar para llegar a una pareja. Es la misma
// lista que exige el disparador de la base.
const NO_LIBERABLE: IdSensible[] = ['datos_personales', 'datos_de_pago', 'firmas', 'precios', 'sorpresas']

function fecha(iso: string) {
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default async function LiberacionesPage({ params }: { params: { id: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  const supabase = createClient()
  const { data: evento } = await supabase
    .from('events').select('id, nombre').eq('id', params.id).maybeSingle()
  if (!evento) notFound()

  const [{ data: fichas, error }, { data: liberadas }, { count: parejas }] = await Promise.all([
    supabase
      .from('tr_documentos')
      .select('id, slug, titulo, resumen, momento, estado, sensible')
      .eq('audiencia', 'pareja')
      .order('orden').order('titulo'),
    supabase.from('tr_liberaciones').select('documento_id, liberado_at').eq('event_id', params.id),
    supabase.from('families').select('id', { count: 'exact', head: true }).eq('event_id', params.id),
  ])

  if (error) {
    const sinTabla = error.code === '42P01' || error.code === 'PGRST205' || /tr_liberaciones|tr_documentos/.test(error.message)
    return (
      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className={`${TARJETA} p-6`}>
          <h1 className="text-lg font-semibold text-ink">
            {sinTabla ? 'El material para parejas todavía no está activado' : 'No se pudo cargar el material'}
          </h1>
          <p className="text-sm text-ink mt-2 leading-relaxed">
            {sinTabla
              ? 'Falta ejecutar en Supabase el archivo 20261215_1300_materiales_para_parejas.sql.'
              : 'Intentar de nuevo en un momento.'}
          </p>
        </div>
      </div>
    )
  }

  const fechaDe = new Map((liberadas ?? []).map(l => [l.documento_id as string, l.liberado_at as string]))
  const lista = (fichas ?? []).map(f => {
    const motivos: string[] = []
    if (f.estado !== 'vigente') motivos.push('no está vigente')
    for (const s of (f.sensible ?? []) as IdSensible[]) if (NO_LIBERABLE.includes(s)) motivos.push(`lleva ${rotuloSensible(s).toLowerCase()}`)
    return { ...f, motivos, liberadoEl: fechaDe.get(f.id as string) ?? null }
  })
  const listas = lista.filter(f => f.motivos.length === 0)
  const bloqueadas = lista.filter(f => f.motivos.length > 0)
  const puedeLiberar = quien.nivel === 'direccion'

  return (
    <div className="p-8 max-w-4xl">
      <h1 className={H1}>Material para las parejas</h1>
      <p className={SUBTITULO}>
        Lo de la biblioteca que las {parejas ?? 0} {parejas === 1 ? 'pareja' : 'parejas'} de {evento.nombre} pueden abrir desde su app.
        Una pareja solo ve lo que se libere aquí para este evento.
      </p>

      {!puedeLiberar && (
        <div className={`${AVISO} mt-6 p-4`}>
          <p className={AVISO_TEXTO}>Liberar y retirar material lo hace solo Dirección.</p>
        </div>
      )}

      <div className={`${TARJETA} mt-6 divide-y divide-line`}>
        {listas.length === 0 && (
          <p className={VACIO}>No hay material marcado para parejas. Se marca en la ficha de la biblioteca.</p>
        )}
        {listas.map(f => (
          <div key={f.id as string} className="flex items-start justify-between gap-4 px-5 py-4">
            <div className="min-w-0">
              <Link href={`/biblioteca/${f.slug}`} className={`text-[15px] font-medium text-ink hover:underline ${FOCO}`}>{f.titulo}</Link>
              <div className="flex items-center gap-2 mt-1.5">
                <span className={PASTILLA_NEUTRA}>{rotuloMomento(f.momento as string)}</span>
                {f.liberadoEl
                  ? <span className={PASTILLA_BIEN}>Liberado el {fecha(f.liberadoEl)}</span>
                  : <span className="text-xs text-gray-ui">Sin liberar</span>}
              </div>
              {f.resumen && <p className="text-sm text-gray-ui mt-2 leading-relaxed">{f.resumen}</p>}
            </div>
            {puedeLiberar && (
              <BotonLiberacion
                eventId={params.id}
                documentoId={f.id as string}
                liberado={!!f.liberadoEl}
                titulo={f.titulo as string}
              />
            )}
          </div>
        ))}
      </div>

      {bloqueadas.length > 0 && (
        <>
          <h2 className="text-sm font-medium text-ink mt-8 mb-2">Marcadas para parejas, pero no se pueden liberar</h2>
          <div className={`${TARJETA} divide-y divide-line`}>
            {bloqueadas.map(f => (
              <div key={f.id as string} className="px-5 py-3">
                <Link href={`/biblioteca/${f.slug}`} className={`text-sm text-ink hover:underline ${FOCO}`}>{f.titulo}</Link>
                <p className="text-xs text-gray-ui mt-0.5">{f.motivos.join(', ')}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
