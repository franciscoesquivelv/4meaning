import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import {
  H1, PASTILLA_ALERTA, PASTILLA_BIEN, PASTILLA_NEUTRA, SUBTITULO, TARJETA_PLANA, TH, TD, VACIO,
} from '@/lib/estilos/oficina'

// Quien vio, copio, creo, cambio o borro cada contraseña. Solo Dirección: la
// base ya impide leer esta tabla a cualquier otro, esto solo evita mostrar una
// pantalla vacia a quien no puede.

const ACCION: Record<string, { rotulo: string; tono: string }> = {
  ver:          { rotulo: 'La vio',               tono: PASTILLA_NEUTRA },
  copiar:       { rotulo: 'La copió',             tono: PASTILLA_NEUTRA },
  ver_notas:    { rotulo: 'Vio las notas',        tono: PASTILLA_NEUTRA },
  copiar_notas: { rotulo: 'Copió las notas',      tono: PASTILLA_NEUTRA },
  crear:        { rotulo: 'La creó',              tono: PASTILLA_BIEN },
  cambiar:      { rotulo: 'La cambió',            tono: PASTILLA_BIEN },
  borrar:       { rotulo: 'La borró',             tono: PASTILLA_ALERTA },
}

type Fila = {
  id: string; nombre: string; accion: string; created_at: string
  profiles: { email: string; full_name: string | null } | null
}

export default async function Accesos() {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  if (quien.nivel !== 'direccion') redirect('/contrasenas')

  const { data } = await createClient()
    .from('tr_contrasenas_rastro')
    .select('id, nombre, accion, created_at, profiles(email, full_name)')
    .order('created_at', { ascending: false })
    .limit(200)
  const filas = (data ?? []) as unknown as Fila[]

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <Link href="/contrasenas" className="text-sm text-gray-ui hover:text-ink">← Contraseñas</Link>
      <h1 className={`${H1} mt-3`}>Quién las ha visto</h1>
      <p className={SUBTITULO}>Los últimos 200 movimientos. Cada vez que alguien ve, copia, crea, cambia o borra una contraseña queda aquí.</p>

      <div className="mt-6">
        {filas.length === 0 ? (
          <div className={VACIO}>Todavía no hay ningún movimiento.</div>
        ) : (
          <div className={`${TARJETA_PLANA} overflow-x-auto`}>
            <table className="w-full min-w-[560px]">
              <thead>
                <tr>
                  <th className={TH}>Cuándo</th>
                  <th className={TH}>Quién</th>
                  <th className={TH}>Qué</th>
                  <th className={TH}>Contraseña</th>
                </tr>
              </thead>
              <tbody>
                {filas.map(f => (
                  <tr key={f.id}>
                    <td className={`${TD} whitespace-nowrap tabular-nums`}>
                      {new Date(f.created_at).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className={TD}>{f.profiles?.full_name || f.profiles?.email || 'Cuenta eliminada'}</td>
                    <td className={TD}><span className={(ACCION[f.accion] ?? ACCION.ver).tono}>{(ACCION[f.accion] ?? { rotulo: f.accion }).rotulo}</span></td>
                    <td className={`${TD} break-words`}>{f.nombre}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
