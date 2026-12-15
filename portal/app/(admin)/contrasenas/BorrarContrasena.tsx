'use client'

import { BTN_PELIGRO } from '@/lib/estilos/oficina'

export default function BorrarContrasena({ accion, nombre }: { accion: () => Promise<void>; nombre: string }) {
  return (
    <form
      action={accion}
      onSubmit={e => {
        if (!confirm(`Borrar "${nombre}". La contraseña guardada se pierde y no se puede recuperar.`)) {
          e.preventDefault()
        }
      }}
    >
      <button type="submit" className={BTN_PELIGRO}>Borrar</button>
    </form>
  )
}
