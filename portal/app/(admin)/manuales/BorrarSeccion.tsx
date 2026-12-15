'use client'

import { BTN_PELIGRO } from '@/lib/estilos/oficina'

export default function BorrarSeccion({ accion, titulo }: { accion: () => Promise<void>; titulo: string }) {
  return (
    <form
      action={accion}
      onSubmit={e => {
        if (!confirm(`Borrar la sección "${titulo}" con su texto y sus versiones anteriores. No se puede deshacer.`)) e.preventDefault()
      }}
    >
      <button type="submit" className={BTN_PELIGRO}>Borrar sección</button>
    </form>
  )
}
