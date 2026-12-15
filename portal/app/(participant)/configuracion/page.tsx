import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import CerrarSesion from './CerrarSesion'

export default async function ConfiguracionPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: perfil } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()

  return (
    <div className="px-5 pt-6 pb-4">
      <h1 className="text-xl font-bold text-ink mb-6">Configuración</h1>

      <div className="bg-white border border-line rounded-xl p-4 mb-4">
        {perfil?.full_name && <p className="text-[15px] font-medium text-ink">{perfil.full_name}</p>}
        <p className="text-sm text-gray-ui break-all">{user.email}</p>
      </div>

      <div className="space-y-3">
        <Link
          href="/nueva-contrasena"
          className="block w-full px-4 py-3 border border-line text-ink text-[15px] font-medium rounded-xl text-center hover:border-wine/40 transition-colors"
        >
          Cambiar contraseña
        </Link>
        <CerrarSesion />
      </div>
    </div>
  )
}
