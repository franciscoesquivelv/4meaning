import type { Nivel } from '@/lib/biblioteca/acceso'
import {
  AUDIENCIAS_CONTRASENA, CATEGORIAS, type FichaContrasena,
} from '@/lib/contrasenas/vocabulario'
import { BTN_PRIMARIO, CAMPO, CAMPO_ETIQUETA, TARJETA } from '@/lib/estilos/oficina'
import CampoContrasena from './CampoContrasena'

// Un solo formulario para crear y para editar. Al editar NUNCA se rellena la
// contraseña: dejarla vacía conserva la guardada, escribir una la reemplaza.
export default function FormularioContrasena({
  accion, ficha, nivel, etiquetaBoton,
}: {
  accion: (formData: FormData) => Promise<void>
  ficha?: FichaContrasena
  nivel: Nivel
  etiquetaBoton: string
}) {
  const editando = Boolean(ficha)
  return (
    <form action={accion} autoComplete="off" className={`${TARJETA} p-6 space-y-5`}>
      <div>
        <label className={CAMPO_ETIQUETA} htmlFor="nombre">Qué es</label>
        <input id="nombre" name="nombre" required defaultValue={ficha?.nombre ?? ''} className={CAMPO} maxLength={120}
          placeholder="Ejemplo: Cuenta de Vercel, Disco KINGSTON" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="categoria">Categoría</label>
          <select id="categoria" name="categoria" defaultValue={ficha?.categoria ?? 'plataforma'} className={CAMPO}>
            {CATEGORIAS.map(c => <option key={c.id} value={c.id}>{c.rotulo}</option>)}
          </select>
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="audiencia">Quién la ve</label>
          {nivel === 'direccion' ? (
            <select id="audiencia" name="audiencia" defaultValue={ficha?.audiencia ?? 'direccion'} className={CAMPO}>
              {AUDIENCIAS_CONTRASENA.map(a => <option key={a.id} value={a.id}>{a.rotulo}</option>)}
            </select>
          ) : (
            <p className="text-sm text-ink min-h-toque flex items-center">
              Dirección y equipo. Solo Dirección cambia quién la ve.
            </p>
          )}
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="url">Dirección web (opcional)</label>
          <input id="url" name="url" defaultValue={ficha?.url ?? ''} className={CAMPO} maxLength={300}
            inputMode="url" autoCapitalize="off" spellCheck={false} placeholder="app.ejemplo.com" />
        </div>
        <div>
          <label className={CAMPO_ETIQUETA} htmlFor="usuario">Usuario o correo (opcional)</label>
          <input id="usuario" name="usuario" defaultValue={ficha?.usuario ?? ''} className={CAMPO} maxLength={200}
            autoCapitalize="off" spellCheck={false} />
        </div>
      </div>

      <CampoContrasena
        requerida={!editando}
        ayuda={editando ? 'Dejar vacío para conservar la guardada. Escribir una nueva solo para reemplazarla.' : 'Se guarda cifrada. Nadie la ve sin que quede registro.'}
      />

      <div>
        <label className={CAMPO_ETIQUETA} htmlFor="notas_secretas">
          Notas secretas (opcional): códigos de recuperación, preguntas de seguridad
        </label>
        <textarea id="notas_secretas" name="notas_secretas" rows={3} className={`${CAMPO} font-mono`} maxLength={4000}
          spellCheck={false} placeholder={editando && ficha?.tieneNotasSecretas ? 'Hay notas guardadas. Escribir aquí solo para reemplazarlas.' : ''} />
        {editando && ficha?.tieneNotasSecretas && (
          <label className="mt-2 flex items-center gap-2 text-sm text-ink min-h-toque">
            <input type="checkbox" name="quitar_notas" className="h-4 w-4" />
            Quitar las notas secretas guardadas
          </label>
        )}
      </div>

      <div>
        <label className={CAMPO_ETIQUETA} htmlFor="nota">Nota visible (opcional). No incluir claves</label>
        <textarea id="nota" name="nota" rows={2} defaultValue={ficha?.nota ?? ''} className={CAMPO} maxLength={500}
          placeholder="Para qué se usa, quién la renueva, cuándo vence" />
      </div>

      <button type="submit" className={BTN_PRIMARIO}>{etiquetaBoton}</button>
    </form>
  )
}
