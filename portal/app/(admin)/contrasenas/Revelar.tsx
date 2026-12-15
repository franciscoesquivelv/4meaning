'use client'

import { useEffect, useRef, useState } from 'react'
import { BTN_FILA } from '@/lib/estilos/oficina'

// Ver o copiar un valor cifrado. La pantalla nunca trae el valor al cargar:
// se pide a la ruta con un clic (queda rastro), se muestra y se esconde solo
// a los 30 segundos.

const SEGUNDOS = 30

type Campo = 'secreto' | 'notas'

export function Revelar({ id, campo, rotulo }: { id: string; campo: Campo; rotulo: string }) {
  const [valor, setValor] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null)

  const olvidar = () => {
    if (reloj.current) clearTimeout(reloj.current)
    reloj.current = null
    setValor(null)
  }
  // Al salir de la pantalla no queda nada en memoria de la interfaz.
  useEffect(() => () => { if (reloj.current) clearTimeout(reloj.current) }, [])

  async function pedir(accion: 'ver' | 'copiar'): Promise<string | null> {
    setTrabajando(true); setAviso(null)
    try {
      const r = await fetch(`/api/contrasenas/${id}/revelar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campo, accion }),
        cache: 'no-store',
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || typeof j.valor !== 'string') {
        setAviso(j.error ?? 'No se pudo abrir.')
        return null
      }
      return j.valor
    } catch {
      setAviso('No se pudo conectar. Intentar de nuevo.')
      return null
    } finally {
      setTrabajando(false)
    }
  }

  async function mostrar() {
    if (valor !== null) { olvidar(); return }
    const v = await pedir('ver')
    if (v === null) return
    setValor(v)
    reloj.current = setTimeout(olvidar, SEGUNDOS * 1000)
  }

  async function copiar() {
    const v = await pedir('copiar')
    if (v === null) return
    try {
      await navigator.clipboard.writeText(v)
      setAviso('Copiada al portapapeles.')
    } catch {
      setAviso('El navegador no permitió copiar. Usar Mostrar.')
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={mostrar} disabled={trabajando} className={BTN_FILA} aria-expanded={valor !== null}>
          {valor !== null ? `Ocultar ${rotulo}` : `Mostrar ${rotulo}`}
        </button>
        <button type="button" onClick={copiar} disabled={trabajando} className={BTN_FILA}>
          Copiar {rotulo}
        </button>
      </div>
      {valor !== null && (
        <pre
          className="font-mono text-sm text-ink bg-paper-2 border border-line rounded-md px-3 py-2 whitespace-pre-wrap break-all select-all"
          data-valor-revelado
        >{valor}</pre>
      )}
      <p className="text-xs text-gray-ui min-h-[1rem]" role="status" aria-live="polite">
        {aviso ?? (valor !== null ? `Se oculta sola en ${SEGUNDOS} segundos.` : '')}
      </p>
    </div>
  )
}

export function CopiarTexto({ texto, rotulo }: { texto: string; rotulo: string }) {
  const [ok, setOk] = useState(false)
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setOk(true)
      setTimeout(() => setOk(false), 2000)
    } catch { /* sin permiso del navegador: el usuario ya se ve en pantalla */ }
  }
  return (
    <button type="button" onClick={copiar} className={BTN_FILA} aria-label={`Copiar ${rotulo}`}>
      {ok ? 'Copiado' : 'Copiar'}
    </button>
  )
}
