'use client'

import { BTN_PRIMARIO } from '@/lib/estilos/oficina'

export default function ImprimirBoton() {
  return <button type="button" onClick={() => window.print()} className={BTN_PRIMARIO}>Imprimir o guardar PDF</button>
}
