'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { BTN_FILA, BTN_PRONTO } from '@/lib/estilos/oficina'
import { liberar, retirar } from './actions'

export default function BotonLiberacion({
  eventId, documentoId, liberado, titulo,
}: { eventId: string; documentoId: string; liberado: boolean; titulo: string }) {
  const router = useRouter()
  const [pendiente, empezar] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function pulsar() {
    if (liberado && !window.confirm(`Retirar «${titulo}» a las parejas de este evento. Dejan de verlo, y el aviso ya publicado se queda.`)) return
    setError(null)
    empezar(async () => {
      const r = await (liberado ? retirar : liberar)(eventId, documentoId)
      if (r.error) setError(r.error)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" onClick={pulsar} disabled={pendiente} className={liberado ? BTN_FILA : BTN_PRONTO}>
        {pendiente ? 'Un momento…' : liberado ? 'Retirar' : 'Liberar'}
      </button>
      {error && <p role="alert" className="text-xs text-red-700 max-w-[18rem] text-right">{error}</p>}
    </div>
  )
}
