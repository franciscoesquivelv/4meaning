'use client'

import { useState } from 'react'
import { BTN_FILA, CAMPO, CAMPO_ETIQUETA } from '@/lib/estilos/oficina'

// El campo de la contraseña del formulario. Puede mostrarse mientras se
// escribe y genera una al azar con el generador del navegador
// (crypto.getRandomValues), sin letras que se confundan entre si.

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#$%&*+-=?@'

function generar(largo = 20): string {
  const limite = Math.floor(256 / ALFABETO.length) * ALFABETO.length
  let salida = ''
  while (salida.length < largo) {
    const lote = crypto.getRandomValues(new Uint8Array(largo * 2))
    for (let i = 0; i < lote.length && salida.length < largo; i++) {
      // Se descartan los bytes que sesgarian el resultado hacia los primeros caracteres.
      if (lote[i] < limite) salida += ALFABETO[lote[i] % ALFABETO.length]
    }
  }
  return salida
}

export default function CampoContrasena({ requerida, ayuda }: { requerida: boolean; ayuda?: string }) {
  const [visible, setVisible] = useState(false)
  const [valor, setValor] = useState('')

  return (
    <div>
      <label className={CAMPO_ETIQUETA} htmlFor="secreto">Contraseña</label>
      <div className="flex flex-wrap gap-2">
        <input
          id="secreto" name="secreto" required={requerida}
          type={visible ? 'text' : 'password'}
          value={valor} onChange={e => setValor(e.target.value)}
          autoComplete="new-password" spellCheck={false} autoCapitalize="off"
          className={`${CAMPO} flex-1 basis-56 font-mono`} maxLength={500}
        />
        <button type="button" className={BTN_FILA} onClick={() => setVisible(v => !v)} aria-pressed={visible}>
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
        <button type="button" className={BTN_FILA} onClick={() => { setValor(generar()); setVisible(true) }}>
          Generar una
        </button>
      </div>
      {ayuda && <p className="text-xs text-gray-ui mt-1.5">{ayuda}</p>}
    </div>
  )
}
