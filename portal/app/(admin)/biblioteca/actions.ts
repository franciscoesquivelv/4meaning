'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { puedeEscribir, quienEs, servicio, BUCKET } from '@/lib/biblioteca/acceso'
import {
  esAudiencia, esEstado, esForma, esMomento, esSensible, slugDe,
  type IdAudiencia, type IdEstado, type IdForma, type IdMomento, type IdSensible,
} from '@/lib/biblioteca/vocabulario'

// Un server action es un endpoint HTTP: cualquiera puede invocarlo, no solo
// quien ve la pantalla. Cada uno comprueba quien es y deja que la base decida
// lo demas: se escribe con el cliente de la persona, nunca con el de servicio.

function texto(f: FormData, k: string): string | null {
  const v = f.get(k)
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t === '' ? null : t
}

type FilaFicha = {
  slug: string; titulo: string; momento: IdMomento; forma: IdForma; estado: IdEstado
  audiencia: IdAudiencia; sensible: IdSensible[]
  resumen: string | null; tipo: string | null; ubicacion_original: string | null
  nota: string | null; fecha_documento: string | null
  en_manual: 'si' | 'parcial' | 'no' | null
}
type Lectura = { error: string; fila?: undefined } | { error?: undefined; fila: FilaFicha }

function leer(f: FormData, nivel: 'direccion' | 'equipo'): Lectura {
  const titulo = texto(f, 'titulo')
  if (!titulo) return { error: 'La ficha necesita un título.' }

  const slug = slugDe(texto(f, 'slug') ?? titulo)
  if (!slug) return { error: 'No se pudo armar una dirección con ese título.' }

  const momento = texto(f, 'momento')
  const forma = texto(f, 'forma')
  const estado = texto(f, 'estado')
  if (!esMomento(momento) || !esForma(forma) || !esEstado(estado)) {
    return { error: 'Falta elegir el momento, la forma o el estado.' }
  }

  // El equipo solo trabaja fichas de equipo: se fuerza aqui, y la base lo
  // vuelve a exigir.
  const pedida = texto(f, 'audiencia')
  const audiencia: IdAudiencia = nivel === 'equipo' ? 'equipo' : (esAudiencia(pedida) ? pedida : 'direccion')

  const sensible = f.getAll('sensible').filter((x): x is IdSensible => esSensible(x))
  const enManual = texto(f, 'en_manual')
  const fecha = texto(f, 'fecha_documento')

  return {
    fila: {
      slug, titulo, momento, forma, estado, audiencia, sensible,
      resumen: texto(f, 'resumen'),
      tipo: texto(f, 'tipo'),
      ubicacion_original: texto(f, 'ubicacion_original'),
      nota: texto(f, 'nota'),
      fecha_documento: fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : null,
      en_manual: enManual === 'si' || enManual === 'parcial' || enManual === 'no' ? enManual : null,
    },
  }
}

export async function crearFicha(formData: FormData) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  const r = leer(formData, quien.nivel)
  if (r.error !== undefined) redirect(`/biblioteca/nuevo?error=${encodeURIComponent(r.error)}`)

  const { data, error } = await createClient()
    .from('tr_documentos')
    .insert({ ...r.fila, creado_por: quien.userId })
    .select('slug')
    .single()

  if (error || !data) {
    const msg = error?.code === '23505'
      ? 'Ya existe una ficha con esa dirección. Cambiar el título o la dirección.'
      : 'No se pudo crear la ficha.'
    redirect(`/biblioteca/nuevo?error=${encodeURIComponent(msg)}`)
  }

  revalidatePath('/biblioteca')
  redirect(`/biblioteca/${data.slug}`)
}

export async function guardarFicha(id: string, slugActual: string, formData: FormData) {
  const quien = await quienEs()
  if (!quien) redirect('/login')

  const volver = (msg: string) =>
    redirect(`/biblioteca/${slugActual}/editar?error=${encodeURIComponent(msg)}`)

  const r = leer(formData, quien.nivel)
  if (r.error !== undefined) return volver(r.error)

  const supabase = createClient()
  const { data: previa } = await supabase
    .from('tr_documentos').select('audiencia').eq('id', id).maybeSingle()
  if (!previa) redirect('/biblioteca')
  if (!puedeEscribir(quien.nivel, previa.audiencia as IdAudiencia)) {
    return volver('Esta ficha solo la modifica Dirección.')
  }

  const { data, error } = await supabase
    .from('tr_documentos').update(r.fila).eq('id', id).select('slug')
  if (error || !data || data.length === 0) {
    const msg = error?.code === '23505'
      ? 'Ya hay una ficha con esa dirección.'
      : 'No se pudo guardar. Si la ficha es de Dirección, solo Dirección la modifica.'
    return volver(msg)
  }

  revalidatePath('/biblioteca')
  redirect(`/biblioteca/${data[0].slug}`)
}

export async function borrarFicha(id: string) {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  if (quien.nivel !== 'direccion') redirect('/biblioteca')

  const supabase = createClient()
  // Los archivos de la ficha se van de la tabla en cascada; los objetos del
  // almacen hay que quitarlos a mano, y se leen antes de borrar.
  const { data: archivos } = await supabase
    .from('tr_archivos').select('path').eq('documento_id', id)

  const { data: borradas } = await supabase
    .from('tr_documentos').delete().eq('id', id).select('id')

  if (borradas && borradas.length > 0 && archivos && archivos.length > 0) {
    await servicio().storage.from(BUCKET).remove(archivos.map(a => a.path))
  }

  revalidatePath('/biblioteca')
  redirect('/biblioteca')
}
