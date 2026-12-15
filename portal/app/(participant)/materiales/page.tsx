import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { familiaVisible } from '@/lib/participante/familia'

const MOMENTO: Record<string, string> = {
  preparacion: 'Antes de llegar',
  retiro: 'En el retiro',
  entrega: 'Entrega',
  seguimiento: 'Después',
  todo_el_ano: 'General',
  venta: 'General',
  contratacion: 'General',
}

function fecha(iso: string | null) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default async function MaterialesPage({ searchParams }: { searchParams: { familia?: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const fam = await familiaVisible(searchParams?.familia)

  // La vista solo devuelve lo liberado al evento de la familia de quien
  // pregunta. Quien mira desde el equipo no tiene familia propia: no ve nada.
  const { data: materiales } = await supabase
    .from('materiales_pareja')
    .select('id, slug, titulo, resumen, tipo, momento, liberado_at')
    .order('liberado_at', { ascending: false })

  return (
    <div className="px-5 pt-6 pb-4">
      <h1 className="text-xl font-bold text-ink mb-1">Materiales</h1>
      <p className="text-sm text-gray-ui mb-6">Documentos que el equipo de Trascendencia pone a su disposición.</p>

      {!fam && (
        <div className="text-center py-16 text-gray-ui text-sm">
          La cuenta aún no está vinculada a un retiro.
        </div>
      )}

      {fam && !materiales?.length && (
        <div className="text-center py-16 text-gray-ui text-sm leading-relaxed max-w-xs mx-auto">
          Todavía no hay materiales. Cuando el equipo comparta uno, aparece aquí y en Avisos.
        </div>
      )}

      {!!materiales?.length && (
        <div className="space-y-3">
          {materiales.map(m => (
            <Link
              key={m.id}
              href={`/materiales/${m.slug}${searchParams?.familia ? `?familia=${searchParams.familia}` : ''}`}
              className="block bg-white border border-line rounded-xl p-4 hover:border-wine/40 transition-colors"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-xs text-terra-ui">{MOMENTO[m.momento as string] ?? 'General'}</span>
                {m.liberado_at && <span className="text-xs text-gray-ui">{fecha(m.liberado_at as string)}</span>}
              </div>
              <p className="font-semibold text-ink text-[15px] leading-snug">{m.titulo}</p>
              {m.resumen && <p className="mt-1.5 text-sm text-gray-ui leading-relaxed line-clamp-3">{m.resumen}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
