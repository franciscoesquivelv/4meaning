'use client'

import { createBrowserClient } from '@supabase/ssr'
import { useState } from 'react'

export default function CerrarSesion() {
  const [saliendo, setSaliendo] = useState(false)

  async function salir() {
    setSaliendo(true)
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return (
    <button
      type="button"
      onClick={salir}
      disabled={saliendo}
      className="w-full px-4 py-3 border border-line text-ink text-[15px] font-medium rounded-xl hover:border-wine/40 transition-colors disabled:opacity-40"
    >
      {saliendo ? 'Saliendo…' : 'Cerrar sesión'}
    </button>
  )
}
