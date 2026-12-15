import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import { cargarManual, imagenesDe } from '@/lib/manuales/datos'
import { H1 } from '@/lib/estilos/oficina'
import EditorSeccion from '../../../EditorSeccion'
import BorrarSeccion from '../../../BorrarSeccion'
import { borrarSeccion, guardarSeccion } from '../../../actions'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const cuando = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', { timeZone: 'America/Mexico_City', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default async function EditarSeccion({ params }: { params: { slug: string; seccion: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  if (!SLUG.test(params.seccion)) notFound()
  // Solo Direccion corrige un manual. La base tambien lo exige.
  if (quien.nivel !== 'direccion') redirect(`/manuales/${params.slug}/${params.seccion}`)

  const manual = await cargarManual(params.slug)
  if (!manual) notFound()
  const { ficha, indice } = manual
  const meta = indice.find(s => s.slug === params.seccion)
  if (!meta) notFound()

  const supabase = createClient()
  const { data: s } = await supabase
    .from('tr_secciones').select('id, titulo, color, cuerpo, updated_at').eq('id', meta.id).maybeSingle()
  if (!s) notFound()

  const { data: versiones } = await supabase
    .from('tr_secciones_historial')
    .select('id, titulo, cuerpo, created_at, profiles(full_name, email)')
    .eq('seccion_id', meta.id)
    .order('created_at', { ascending: false })
    .limit(10)
  const historial = (versiones ?? []).map(v => {
    const p = v.profiles as unknown as { full_name: string | null; email: string } | null
    return { id: v.id as string, titulo: v.titulo as string, cuerpo: v.cuerpo as string, cuando: cuando(v.created_at as string), quien: p ? (p.full_name || p.email) : 'Cuenta eliminada' }
  })

  const posiciones = [
    { valor: '', rotulo: 'No mover' },
    { valor: 'inicio', rotulo: 'Al principio del manual' },
    ...indice.filter(x => x.id !== meta.id).map(x => ({ valor: x.id, rotulo: `Después de: ${x.titulo}` })),
  ]

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <Link href={`/manuales/${ficha.slug}/${meta.slug}`} className="text-sm text-gray-ui hover:text-ink">← {s.titulo as string}</Link>
      <div className="mt-3 mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className={H1}>Editar sección</h1>
        <BorrarSeccion accion={borrarSeccion.bind(null, ficha.slug, meta.id)} titulo={s.titulo as string} />
      </div>
      <EditorSeccion
        accion={guardarSeccion.bind(null, ficha.slug, meta.id)}
        modo="editar"
        inicial={{ titulo: s.titulo as string, color: (s.color as string | null) ?? '', cuerpo: s.cuerpo as string, cargadoEn: s.updated_at as string }}
        imagenes={await imagenesDe(ficha.id)}
        historial={historial}
        posiciones={posiciones}
        etiqueta="Guardar cambios"
      />
    </div>
  )
}
