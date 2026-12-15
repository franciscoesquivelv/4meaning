import {
  AUDIENCIAS, ESTADOS, FORMAS, MOMENTOS, SENSIBLES, type Ficha,
} from '@/lib/biblioteca/vocabulario'
import type { Nivel } from '@/lib/biblioteca/acceso'
import { BTN_PRIMARIO, CAMPO, CAMPO_ETIQUETA, TARJETA } from '@/lib/estilos/oficina'

// Un solo formulario para crear y para editar. Server component: no guarda
// estado, el envio es un server action.
export default function FormularioFicha({
  accion, ficha, nivel, etiquetaBoton,
}: {
  accion: (formData: FormData) => Promise<void>
  ficha?: Ficha
  nivel: Nivel
  etiquetaBoton: string
}) {
  return (
    <form action={accion} className={`${TARJETA} p-6 space-y-5`}>
      <div>
        <label className={CAMPO_ETIQUETA} htmlFor="titulo">Título</label>
        <input id="titulo" name="titulo" required defaultValue={ficha?.titulo ?? ''} className={CAMPO} maxLength={200} />
      </div>

      <div>
        <label className={CAMPO_ETIQUETA} htmlFor="resumen">Qué es, en una o dos frases</label>
        <textarea id="resumen" name="resumen" rows={3} defaultValue={ficha?.resumen ?? ''} className={CAMPO} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="tipo">Tipo (manual, guion, carta, acuerdo…)</label>
          <input id="tipo" name="tipo" defaultValue={ficha?.tipo ?? ''} className={CAMPO} maxLength={80} />
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="momento">Momento</label>
          <select id="momento" name="momento" defaultValue={ficha?.momento ?? 'todo_el_ano'} className={CAMPO}>
            {MOMENTOS.map(m => <option key={m.id} value={m.id}>{m.rotulo}</option>)}
          </select>
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="forma">Forma</label>
          <select id="forma" name="forma" defaultValue={ficha?.forma ?? 'archivo'} className={CAMPO}>
            {FORMAS.map(m => <option key={m.id} value={m.id}>{m.rotulo}</option>)}
          </select>
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="estado">Estado</label>
          <select id="estado" name="estado" defaultValue={ficha?.estado ?? 'vigente'} className={CAMPO}>
            {ESTADOS.map(m => <option key={m.id} value={m.id}>{m.rotulo}</option>)}
          </select>
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="audiencia">Quién la ve</label>
          {nivel === 'direccion' ? (
            <select id="audiencia" name="audiencia" defaultValue={ficha?.audiencia ?? 'direccion'} className={CAMPO}>
              {AUDIENCIAS.map(m => <option key={m.id} value={m.id}>{m.rotulo}</option>)}
            </select>
          ) : (
            <p className="text-sm text-ink min-h-toque flex items-center">
              Equipo. Solo Dirección cambia quién ve una ficha.
            </p>
          )}
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="fecha_documento">Fecha del documento</label>
          <input id="fecha_documento" name="fecha_documento" type="date" defaultValue={ficha?.fecha_documento ?? ''} className={CAMPO} />
        </div>
      </div>

      <fieldset>
        <legend className={CAMPO_ETIQUETA}>Qué contiene que no debe salir de aquí</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {SENSIBLES.map(s => (
            <label key={s.id} className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="sensible" value={s.id} defaultChecked={ficha?.sensible.includes(s.id)} />
              {s.rotulo}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label className={CAMPO_ETIQUETA} htmlFor="ubicacion_original">Dónde está el original</label>
        <input
          id="ubicacion_original" name="ubicacion_original" defaultValue={ficha?.ubicacion_original ?? ''}
          className={CAMPO} placeholder="Disco, carpeta o enlace. Sin nombres de familias."
        />
      </div>

      <div>
        <label className={CAMPO_ETIQUETA} htmlFor="nota">Nota</label>
        <textarea id="nota" name="nota" rows={3} defaultValue={ficha?.nota ?? ''} className={CAMPO} />
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-gray-ui">Opciones avanzadas</summary>
        <div className="grid gap-4 sm:grid-cols-2 mt-4">
          <div>
            <label className={CAMPO_ETIQUETA} htmlFor="slug">Dirección en el portal</label>
            <input
              id="slug" name="slug" defaultValue={ficha?.slug ?? ''} className={CAMPO}
              placeholder="Se arma sola con el título"
            />
          </div>
          <div>
            <label className={CAMPO_ETIQUETA} htmlFor="en_manual">¿Ya está en el manual vigente?</label>
            <select id="en_manual" name="en_manual" defaultValue={ficha?.en_manual ?? ''} className={CAMPO}>
              <option value="">Sin revisar</option>
              <option value="si">Sí</option>
              <option value="parcial">En parte</option>
              <option value="no">No</option>
            </select>
          </div>
        </div>
      </details>

      <div className="pt-1">
        <button type="submit" className={BTN_PRIMARIO}>{etiquetaBoton}</button>
      </div>
    </form>
  )
}
