'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { BTN_PRIMARIO, CAMPO, CAMPO_ETIQUETA, AVISO, AVISO_TEXTO } from '@/lib/estilos/oficina'

const BUCKET = 'trascendencia-archivos'

// Tres pasos, a proposito: pedir permiso de subida, subir directo al almacen,
// y registrar. Si el navegador se cae a medias no queda una fila apuntando a
// un archivo que no esta.
export default function SubirArchivo({ documentoId }: { documentoId: string }) {
  const router = useRouter()
  const entrada = useRef<HTMLInputElement>(null)
  const [version, setVersion] = useState('')
  const [oficial, setOficial] = useState(false)
  const [estado, setEstado] = useState<'libre' | 'subiendo'>('libre')
  const [error, setError] = useState<string | null>(null)
  const [nombreElegido, setNombreElegido] = useState('')

  async function subir() {
    const archivo = entrada.current?.files?.[0]
    if (!archivo) { setError('Elegir un archivo.'); return }
    setError(null)
    setEstado('subiendo')
    try {
      const r1 = await fetch('/api/biblioteca/archivos/subir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documento_id: documentoId, nombre: archivo.name,
          mime: archivo.type, bytes: archivo.size,
        }),
      })
      const j1 = await r1.json()
      if (!r1.ok) throw new Error(j1.error ?? 'No se pudo preparar la subida.')

      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      )
      const { error: errorSubida } = await supabase.storage
        .from(BUCKET).uploadToSignedUrl(j1.ruta, j1.token, archivo)
      if (errorSubida) throw new Error('No se pudo subir el archivo. Intentar de nuevo.')

      const r3 = await fetch('/api/biblioteca/archivos/registrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documento_id: documentoId, ruta: j1.ruta, nombre: archivo.name,
          version_etiqueta: version, es_pdf_oficial: oficial,
        }),
      })
      const j3 = await r3.json()
      if (!r3.ok) throw new Error(j3.error ?? 'No se pudo guardar el archivo.')

      if (entrada.current) entrada.current.value = ''
      setNombreElegido(''); setVersion(''); setOficial(false)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo subir.')
    } finally {
      setEstado('libre')
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="archivo">Archivo (máximo 50 MB)</label>
          <input
            id="archivo" ref={entrada} type="file"
            onChange={e => setNombreElegido(e.target.files?.[0]?.name ?? '')}
            className={CAMPO}
            disabled={estado === 'subiendo'}
          />
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="version">Versión (opcional)</label>
          <input
            id="version" value={version} onChange={e => setVersion(e.target.value)}
            placeholder="Ej. 2026, v4" maxLength={60}
            className={CAMPO} disabled={estado === 'subiendo'}
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox" checked={oficial} onChange={e => setOficial(e.target.checked)}
          disabled={estado === 'subiendo'}
        />
        Es el PDF oficial de esta ficha
      </label>
      {error && (
        <div className={AVISO} role="alert"><p className={AVISO_TEXTO}>{error}</p></div>
      )}
      <button
        type="button" onClick={subir}
        disabled={estado === 'subiendo' || !nombreElegido}
        className={BTN_PRIMARIO}
      >
        {estado === 'subiendo' ? 'Subiendo…' : 'Subir archivo'}
      </button>
    </div>
  )
}
