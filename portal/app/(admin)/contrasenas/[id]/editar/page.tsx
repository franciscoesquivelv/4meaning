import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { puedeEscribir, quienEs } from '@/lib/biblioteca/acceso'
import { hayClave } from '@/lib/contrasenas/cifrado'
import type { FichaContrasena, IdAudienciaContrasena, IdCategoria } from '@/lib/contrasenas/vocabulario'
import { AVISO, AVISO_TEXTO, H1 } from '@/lib/estilos/oficina'
import FormularioContrasena from '../../FormularioContrasena'
import { guardarContrasena } from '../../actions'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditarContrasena({
  params, searchParams,
}: { params: { id: string }; searchParams: { error?: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  if (!UUID.test(params.id)) notFound()

  const { data } = await createClient()
    .from('tr_contrasenas')
    .select('id, nombre, categoria, url, usuario, nota, audiencia, secreto_cambiado_at, notas_secretas')
    .eq('id', params.id).maybeSingle()
  // Si la base no la deja ver, no aparece: es el mismo 404 que una que no existe.
  if (!data) notFound()

  const ficha: FichaContrasena = {
    id: data.id, nombre: data.nombre, categoria: data.categoria as IdCategoria, url: data.url,
    usuario: data.usuario, nota: data.nota, audiencia: data.audiencia as IdAudienciaContrasena,
    tieneNotasSecretas: Boolean(data.notas_secretas), secretoCambiadoAt: data.secreto_cambiado_at,
  }
  if (!puedeEscribir(quien.nivel, ficha.audiencia)) redirect('/contrasenas')

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <Link href="/contrasenas" className="text-sm text-gray-ui hover:text-ink">← Contraseñas</Link>
      <h1 className={`${H1} mt-3`}>Editar: {ficha.nombre}</h1>
      {(searchParams.error || !hayClave()) && (
        <div className={`${AVISO} mt-5`} role="alert">
          <p className={AVISO_TEXTO}>
            {searchParams.error ?? 'Falta la clave de cifrado en el servidor. Sin ella no se pueden guardar contraseñas.'}
          </p>
        </div>
      )}
      <div className="mt-6">
        <FormularioContrasena
          accion={guardarContrasena.bind(null, ficha.id)} ficha={ficha} nivel={quien.nivel} etiquetaBoton="Guardar cambios"
        />
      </div>
    </div>
  )
}
