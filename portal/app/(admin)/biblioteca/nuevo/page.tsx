import Link from 'next/link'
import { redirect } from 'next/navigation'
import { quienEs } from '@/lib/biblioteca/acceso'
import { AVISO, AVISO_TEXTO, H1, SUBTITULO } from '@/lib/estilos/oficina'
import FormularioFicha from '../FormularioFicha'
import { crearFicha } from '../actions'

export default async function NuevaFicha({ searchParams }: { searchParams: { error?: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <Link href="/biblioteca" className="text-sm text-gray-ui hover:text-ink">← Biblioteca</Link>
      <h1 className={`${H1} mt-3`}>Nueva ficha</h1>
      <p className={SUBTITULO}>
        Nace visible solo para Dirección. Cámbialo aquí si el equipo la necesita.
      </p>
      {searchParams.error && (
        <div className={`${AVISO} mt-5`} role="alert">
          <p className={AVISO_TEXTO}>{searchParams.error}</p>
        </div>
      )}
      <div className="mt-6">
        <FormularioFicha accion={crearFicha} nivel={quien.nivel} etiquetaBoton="Crear ficha" />
      </div>
    </div>
  )
}
