import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { quienEs } from '@/lib/biblioteca/acceso'
import { cargarManual, imagenesDe } from '@/lib/manuales/datos'
import { H1 } from '@/lib/estilos/oficina'
import EditorSeccion from '../../EditorSeccion'
import { crearSeccion } from '../../actions'

export default async function NuevaSeccion({ params }: { params: { slug: string } }) {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  if (quien.nivel !== 'direccion') redirect(`/manuales/${params.slug}`)

  const manual = await cargarManual(params.slug)
  if (!manual) notFound()
  const { ficha, indice } = manual

  const posiciones = [
    { valor: 'final', rotulo: 'Al final del manual' },
    { valor: 'inicio', rotulo: 'Al principio del manual' },
    ...indice.map(x => ({ valor: x.id, rotulo: `Después de: ${x.titulo}` })),
  ]

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <Link href={`/manuales/${ficha.slug}`} className="text-sm text-gray-ui hover:text-ink">← {ficha.titulo}</Link>
      <h1 className={`${H1} mt-3 mb-6`}>Nueva sección</h1>
      <EditorSeccion
        accion={crearSeccion.bind(null, ficha.slug)}
        modo="nueva"
        inicial={{ titulo: '', color: '', cuerpo: '', cargadoEn: 'nueva' }}
        imagenes={await imagenesDe(ficha.id)}
        historial={[]}
        posiciones={posiciones}
        etiqueta="Crear sección"
      />
    </div>
  )
}
