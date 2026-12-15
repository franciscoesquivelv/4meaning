import Link from 'next/link'
import { redirect } from 'next/navigation'
import { quienEs } from '@/lib/biblioteca/acceso'
import { hayClave } from '@/lib/contrasenas/cifrado'
import { AVISO, AVISO_TEXTO, H1 } from '@/lib/estilos/oficina'
import FormularioContrasena from '../FormularioContrasena'
import { crearContrasena } from '../actions'

export default async function NuevaContrasena({ searchParams }: { searchParams: { error?: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <Link href="/contrasenas" className="text-sm text-gray-ui hover:text-ink">← Contraseñas</Link>
      <h1 className={`${H1} mt-3`}>Nueva contraseña</h1>
      {(searchParams.error || !hayClave()) && (
        <div className={`${AVISO} mt-5`} role="alert">
          <p className={AVISO_TEXTO}>
            {searchParams.error ?? 'Falta la clave de cifrado en el servidor. Sin ella no se pueden guardar contraseñas.'}
          </p>
        </div>
      )}
      <div className="mt-6">
        <FormularioContrasena accion={crearContrasena} nivel={quien.nivel} etiquetaBoton="Guardar" />
      </div>
    </div>
  )
}
