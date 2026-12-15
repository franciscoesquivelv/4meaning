'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { BTN_PELIGRO } from '@/lib/estilos/oficina'

export function QuitarArchivo({ id, nombre }: { id: string; nombre: string }) {
  const router = useRouter()
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function quitar() {
    if (!confirm(`Quitar "${nombre}" de la biblioteca. El archivo se borra del almacén y no se puede recuperar desde aquí.`)) return
    setTrabajando(true); setError(null)
    const r = await fetch(`/api/biblioteca/archivos/${id}`, { method: 'DELETE' })
    if (!r.ok) {
      const j = await r.json().catch(() => ({}))
      setError(j.error ?? 'No se pudo quitar.')
      setTrabajando(false)
      return
    }
    router.refresh()
  }

  return (
    <>
      <button type="button" onClick={quitar} disabled={trabajando} className={BTN_PELIGRO}>
        {trabajando ? 'Quitando…' : 'Quitar'}
      </button>
      {error && <span role="alert" className="text-xs text-alerta ml-2">{error}</span>}
    </>
  )
}

export function BorrarFicha({ accion, titulo }: { accion: () => Promise<void>; titulo: string }) {
  return (
    <form
      action={accion}
      onSubmit={e => {
        if (!confirm(`Borrar la ficha "${titulo}" y todos sus archivos. No se puede deshacer.`)) {
          e.preventDefault()
        }
      }}
    >
      <button type="submit" className={BTN_PELIGRO}>Borrar ficha</button>
    </form>
  )
}
