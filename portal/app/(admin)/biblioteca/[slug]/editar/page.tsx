import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { puedeEscribir, quienEs } from '@/lib/biblioteca/acceso'
import type { Ficha } from '@/lib/biblioteca/vocabulario'
import { AVISO, AVISO_TEXTO, H1 } from '@/lib/estilos/oficina'
import FormularioFicha from '../../FormularioFicha'
import { guardarFicha } from '../../actions'

export default async function EditarFicha({
  params, searchParams,
}: { params: { slug: string }; searchParams: { error?: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  const { data } = await createClient()
    .from('tr_documentos').select('*').eq('slug', params.slug).maybeSingle()
  if (!data) notFound()
  const ficha = data as Ficha
  if (!puedeEscribir(quien.nivel, ficha.audiencia)) redirect(`/biblioteca/${ficha.slug}`)

  const accion = guardarFicha.bind(null, ficha.id, ficha.slug)

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <Link href={`/biblioteca/${ficha.slug}`} className="text-sm text-gray-ui hover:text-ink">← {ficha.titulo}</Link>
      <h1 className={`${H1} mt-3`}>Editar ficha</h1>
      {searchParams.error && (
        <div className={`${AVISO} mt-5`} role="alert">
          <p className={AVISO_TEXTO}>{searchParams.error}</p>
        </div>
      )}
      <div className="mt-6">
        <FormularioFicha accion={accion} ficha={ficha} nivel={quien.nivel} etiquetaBoton="Guardar cambios" />
      </div>
    </div>
  )
}
