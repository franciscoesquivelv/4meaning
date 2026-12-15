'use client'

import { useEffect, useMemo, useState } from 'react'
import { useFormState, useFormStatus } from 'react-dom'
import { Marcado } from '@/components/manuales/Marcado'
import { parsear } from '@/lib/manuales/marcado'
import { AVISO, AVISO_TEXTO, BTN_FILA, BTN_PRIMARIO, CAMPO, CAMPO_ETIQUETA, TARJETA } from '@/lib/estilos/oficina'
import type { Estado } from './actions'

type Version = { id: string; titulo: string; cuerpo: string; cuando: string; quien: string }

const AYUDA = `### Subtítulo                 (cuatro almohadillas para uno más pequeño: ####)
Un párrafo por línea.        Las **negritas** van entre dos asteriscos.
- Una viñeta                 1. Una lista numerada
{w:24,76}                    (opcional) anchos de las columnas de la tabla
| Columna | Columna |        la primera fila es el encabezado
::guion                      lo que se dice en voz alta, una línea por párrafo;
Texto que se dice.           las líneas que empiezan con "- " son viñetas
::
::carta ... ::               el texto de una carta, en cursiva
::pista ... ::               un recordatorio breve para quien conduce
::cuidar ... ::              un momento sensible
::caja Título ... ::         un recuadro
::pendiente Título ... ::    lo que todavía no está escrito
[imagen b44 3.9]             una imagen del manual y su ancho en pulgadas`

function Guardar({ etiqueta }: { etiqueta: string }) {
  const { pending } = useFormStatus()
  return <button type="submit" disabled={pending} className={BTN_PRIMARIO}>{pending ? 'Guardando…' : etiqueta}</button>
}

export default function EditorSeccion({
  accion, modo, inicial, imagenes, historial, posiciones, etiqueta,
}: {
  accion: (previo: Estado, fd: FormData) => Promise<Estado>
  modo: 'editar' | 'nueva'
  inicial: { titulo: string; color: string; cuerpo: string; cargadoEn: string }
  imagenes: Record<string, string>
  historial: Version[]
  posiciones: { valor: string; rotulo: string }[]
  etiqueta: string
}) {
  const [estado, enviar] = useFormState(accion, { error: null } as Estado)
  const [titulo, setTitulo] = useState(inicial.titulo)
  const [cuerpo, setCuerpo] = useState(inicial.cuerpo)
  const sucio = titulo !== inicial.titulo || cuerpo !== inicial.cuerpo
  const { bloques, avisos } = useMemo(() => parsear(cuerpo), [cuerpo])

  // Avisa antes de salir con cambios sin guardar.
  useEffect(() => {
    if (!sucio) return
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', f)
    return () => window.removeEventListener('beforeunload', f)
  }, [sucio])

  const imagen = (clave: string) => (imagenes[clave] ? `/api/manuales/imagen/${imagenes[clave]}` : null)

  return (
    <form action={enviar} className="space-y-5">
      {estado.error && (
        <div className={AVISO} role="alert"><p className={AVISO_TEXTO}>{estado.error}</p></div>
      )}

      <div className={`${TARJETA} p-5 grid gap-4 sm:grid-cols-2`}>
        <div className="sm:col-span-2">
          <label className={CAMPO_ETIQUETA} htmlFor="titulo">Título de la sección</label>
          <input id="titulo" name="titulo" required maxLength={200} value={titulo} onChange={e => setTitulo(e.target.value)} className={CAMPO} />
        </div>
        {modo === 'nueva' && (
          <div>
            <label className={CAMPO_ETIQUETA} htmlFor="nivel">Es</label>
            <select id="nivel" name="nivel" defaultValue="2" className={CAMPO}>
              <option value="2">Un capítulo</option>
              <option value="1">Una parte nueva (agrupa capítulos)</option>
            </select>
          </div>
        )}
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="color">Color del tema (opcional)</label>
          <input id="color" name="color" defaultValue={inicial.color} maxLength={7} className={`${CAMPO} font-mono`} placeholder="385623" autoCapitalize="off" spellCheck={false} />
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="despues">{modo === 'nueva' ? 'Colocar' : 'Mover (opcional)'}</label>
          <select id="despues" name="despues" defaultValue={modo === 'nueva' ? 'final' : ''} className={CAMPO}>
            {posiciones.map(p => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
          </select>
        </div>
      </div>
      <input type="hidden" name="cargado_en" value={inicial.cargadoEn} />

      <details className={`${TARJETA} px-5 py-3`}>
        <summary className="cursor-pointer text-sm font-medium text-ink min-h-toque flex items-center">Cómo se escribe</summary>
        <pre className="mt-2 overflow-x-auto text-xs leading-relaxed text-ink font-mono whitespace-pre">{AYUDA}</pre>
      </details>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="cuerpo">Texto</label>
          <textarea
            id="cuerpo" name="cuerpo" value={cuerpo} onChange={e => setCuerpo(e.target.value)}
            rows={28} spellCheck lang="es" maxLength={200000}
            className={`${CAMPO} font-mono leading-relaxed resize-y`}
          />
          {avisos.length > 0 && (
            <div className={`${AVISO} mt-3`} role="status">
              <p className={`${AVISO_TEXTO} font-medium`}>Formato por revisar:</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-ink space-y-0.5">{avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </div>
          )}
        </div>
        <section aria-label="Vista previa" className="min-w-0">
          <p className={CAMPO_ETIQUETA}>Vista previa</p>
          <div className={`${TARJETA} p-5 max-h-[calc(100vh-10rem)] overflow-y-auto`}>
            {bloques.length === 0 ? <p className="text-sm text-gray-ui">La vista previa aparece al escribir.</p> : <Marcado bloques={bloques} imagen={imagen} />}
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Guardar etiqueta={etiqueta} />
        {sucio && <span className="text-xs text-gray-ui">Hay cambios sin guardar.</span>}
      </div>

      {historial.length > 0 && (
        <details className={`${TARJETA} px-5 py-3`}>
          <summary className="cursor-pointer text-sm font-medium text-ink min-h-toque flex items-center">
            Versiones anteriores ({historial.length})
          </summary>
          <p className="text-xs text-gray-ui mt-1">Cada cambio guardado deja aquí la versión anterior. «Usar esta versión» la pasa al editor y no se guarda hasta pulsar Guardar.</p>
          <ul className="mt-3 divide-y divide-line">
            {historial.map(v => (
              <li key={v.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="text-sm text-ink">{v.cuando}</p>
                  <p className="text-xs text-gray-ui">{v.quien}</p>
                  <p className="mt-1 text-xs text-gray-ui line-clamp-2">{v.cuerpo.replace(/\s+/g, ' ').slice(0, 200)}</p>
                </div>
                <button type="button" className={BTN_FILA} onClick={() => { setTitulo(v.titulo); setCuerpo(v.cuerpo) }}>Usar esta versión</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </form>
  )
}
