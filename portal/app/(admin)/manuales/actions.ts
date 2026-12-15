'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import { slugDeTitulo } from '@/lib/manuales/marcado'

// Un server action es un endpoint HTTP: cualquiera puede invocarlo. Cada uno
// comprueba quien es y deja que la base decida lo demas: se escribe con el
// cliente de la persona, nunca con el de servicio, y solo Direccion puede.
//
// Devuelven un estado en vez de redirigir cuando algo falla, para que el
// editor conserve lo que la persona estaba escribiendo.

export type Estado = { error: string | null }

// Estas dos rutas son fijas dentro de /manuales/[slug]: una seccion con ese
// nombre quedaria tapada.
const RESERVADOS = new Set(['nueva', 'imprimir'])
const LIMITE_CUERPO = 200000

const texto = (f: FormData, k: string) => {
  const v = f.get(k)
  return typeof v === 'string' ? v.trim() : ''
}

async function direccion() {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  return quien
}

type Datos = { titulo: string; color: string | null; cuerpo: string }

function leer(f: FormData): { error: string } | { datos: Datos } {
  const titulo = texto(f, 'titulo')
  if (!titulo) return { error: 'La sección necesita un título.' }
  if (titulo.length > 200) return { error: 'El título supera el máximo de 200 caracteres.' }
  const colorCrudo = texto(f, 'color').replace(/^#/, '')
  if (colorCrudo && !/^[0-9A-Fa-f]{6}$/.test(colorCrudo)) {
    return { error: 'El color se escribe con seis caracteres, por ejemplo 385623.' }
  }
  const cuerpo = String(f.get('cuerpo') ?? '').replace(/\r\n?/g, '\n').replace(/\s+$/, '')
  if (cuerpo.length > LIMITE_CUERPO) return { error: 'El texto supera el máximo de una sección. Dividirlo en dos.' }
  return { datos: { titulo, color: colorCrudo ? colorCrudo.toUpperCase() : null, cuerpo } }
}

// Calcula el `orden` de una seccion que va DESPUES de otra ('inicio' la pone
// primera). Usa el punto medio; si no queda hueco, vuelve a numerar todo de 10
// en 10 y deja el lugar.
async function ordenDespues(
  supabase: ReturnType<typeof createClient>, documentoId: string, despues: string, excluirId?: string,
): Promise<{ orden: number } | { error: string }> {
  const { data } = await supabase
    .from('tr_secciones').select('id, orden').eq('documento_id', documentoId).order('orden', { ascending: true })
  const lista = (data ?? []).filter(s => s.id !== excluirId) as { id: string; orden: number }[]
  const i = despues === 'inicio' ? -1 : lista.findIndex(s => s.id === despues)
  if (despues !== 'inicio' && i < 0) return { error: 'No se encontró la sección después de la cual colocarla.' }
  const a = i >= 0 ? lista[i].orden : 0
  const b = lista[i + 1]?.orden ?? a + 20
  if (b - a >= 2) return { orden: Math.floor((a + b) / 2) }

  const resultados = await Promise.all(lista.map((s, k) =>
    supabase.from('tr_secciones').update({ orden: (k + (k > i ? 2 : 1)) * 10 }).eq('id', s.id)))
  if (resultados.some(r => r.error)) return { error: 'No se pudo reordenar. Intentar de nuevo.' }
  return { orden: (i + 2) * 10 }
}

export async function guardarSeccion(slugManual: string, seccionId: string, _previo: Estado, formData: FormData): Promise<Estado> {
  await direccion()
  const r = leer(formData)
  if ('error' in r) return { error: r.error }
  const cargadoEn = texto(formData, 'cargado_en')
  if (!cargadoEn) return { error: 'No se pudo identificar la versión que se estaba editando. Recargar la página.' }

  const supabase = createClient()
  const { data: actual } = await supabase.from('tr_secciones').select('slug, documento_id').eq('id', seccionId).maybeSingle()
  if (!actual) return { error: 'Esta sección ya no existe o no hay permiso para cambiarla.' }

  const cambios: Record<string, unknown> = { ...r.datos }
  const despues = texto(formData, 'despues')
  if (despues) {
    const o = await ordenDespues(supabase, actual.documento_id as string, despues, seccionId)
    if ('error' in o) return { error: o.error }
    cambios.orden = o.orden
  }

  // Solo se guarda si nadie la cambio desde que se abrio: se compara la marca
  // de la ultima modificacion tal como la entrego la base.
  const { data, error } = await supabase
    .from('tr_secciones').update(cambios).eq('id', seccionId).eq('updated_at', cargadoEn).select('slug')
  if (error) return { error: 'No se pudo guardar. Intentar de nuevo.' }
  if (!data || data.length === 0) {
    return { error: 'Otra persona modificó esta sección mientras se editaba. Copiar el texto, recargar la página y aplicar el cambio de nuevo.' }
  }

  revalidatePath(`/manuales/${slugManual}`, 'layout')
  redirect(`/manuales/${slugManual}/${data[0].slug}`)
}

export async function crearSeccion(slugManual: string, _previo: Estado, formData: FormData): Promise<Estado> {
  const quien = await direccion()
  const r = leer(formData)
  if ('error' in r) return { error: r.error }
  const nivel = texto(formData, 'nivel') === '1' ? 1 : 2

  const supabase = createClient()
  const { data: ficha } = await supabase.from('tr_documentos').select('id').eq('slug', slugManual).maybeSingle()
  if (!ficha) return { error: 'No se encontró el manual.' }

  const { data: existentes } = await supabase.from('tr_secciones').select('slug').eq('documento_id', ficha.id)
  const usados = new Set((existentes ?? []).map(s => s.slug as string))
  let slug = slugDeTitulo(r.datos.titulo)
  if (RESERVADOS.has(slug)) slug = `${slug}-seccion`
  const base = slug
  for (let n = 2; usados.has(slug); n++) slug = `${base}-${n}`

  const despues = texto(formData, 'despues') || 'final'
  let orden: number
  if (despues === 'final') {
    const { data: ultima } = await supabase
      .from('tr_secciones').select('orden').eq('documento_id', ficha.id).order('orden', { ascending: false }).limit(1)
    orden = (ultima?.[0]?.orden ?? 0) + 10
  } else {
    const o = await ordenDespues(supabase, ficha.id as string, despues)
    if ('error' in o) return { error: o.error }
    orden = o.orden
  }

  const { error } = await supabase.from('tr_secciones').insert({
    documento_id: ficha.id, orden, nivel, slug, ...r.datos, updated_by: quien.userId,
  })
  if (error) return { error: 'No se pudo crear la sección.' }

  revalidatePath(`/manuales/${slugManual}`, 'layout')
  redirect(`/manuales/${slugManual}/${slug}`)
}

export async function borrarSeccion(slugManual: string, seccionId: string) {
  await direccion()
  // Si la base no borra nada (no es Direccion, o ya no existe) el resultado es el mismo: volver al manual.
  await createClient().from('tr_secciones').delete().eq('id', seccionId)
  revalidatePath(`/manuales/${slugManual}`, 'layout')
  redirect(`/manuales/${slugManual}`)
}
