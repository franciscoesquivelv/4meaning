import { createClient } from '@/lib/supabase/server'
import type { Ficha } from '@/lib/biblioteca/vocabulario'

// Lo que el lector, el editor y la impresion piden a la base. Todo se lee con el
// cliente de la persona: si las politicas no le dejan ver la ficha, no aparece
// ni ella ni sus secciones, y quien llama responde 404.

export type SeccionIndice = {
  id: string
  orden: number
  nivel: 1 | 2
  titulo: string
  slug: string
  color: string | null
  palabras: number
}

export type SeccionCompleta = SeccionIndice & {
  cuerpo: string
  updated_at: string
}

export type Parte = { parte: SeccionIndice | null; capitulos: SeccionIndice[] }

export const COLUMNAS_INDICE = 'id, orden, nivel, titulo, slug, color'

const cuentaPalabras = (t: string) => (t.match(/\S+/g) ?? []).length

export async function cargarManual(slug: string): Promise<{ ficha: Ficha; indice: SeccionIndice[] } | null> {
  const supabase = createClient()
  const { data: ficha } = await supabase.from('tr_documentos').select('*').eq('slug', slug).maybeSingle()
  if (!ficha) return null
  // El indice trae el cuerpo solo para contar palabras (tiempo de lectura); no
  // se devuelve. Un manual entero pesa del orden de cientos de KB.
  const { data } = await supabase
    .from('tr_secciones')
    .select(`${COLUMNAS_INDICE}, cuerpo`)
    .eq('documento_id', ficha.id)
    .order('orden', { ascending: true })
  const indice: SeccionIndice[] = (data ?? []).map((s: Record<string, unknown>) => ({
    id: s.id as string, orden: s.orden as number, nivel: s.nivel as 1 | 2, titulo: s.titulo as string,
    slug: s.slug as string, color: (s.color as string | null) ?? null, palabras: cuentaPalabras(s.cuerpo as string),
  }))
  return { ficha: ficha as Ficha, indice }
}

// Agrupa el indice por partes: cada titulo de nivel 1 abre un grupo; los de
// nivel 2 que vienen antes de la primera parte forman un grupo sin parte.
export function agruparPartes(indice: SeccionIndice[]): Parte[] {
  const grupos: Parte[] = []
  for (const s of indice) {
    if (s.nivel === 1) grupos.push({ parte: s, capitulos: [] })
    else {
      if (!grupos.length) grupos.push({ parte: null, capitulos: [] })
      grupos[grupos.length - 1].capitulos.push(s)
    }
  }
  return grupos
}

// La parte a la que pertenece una seccion de nivel 2.
export function parteDe(indice: SeccionIndice[], id: string): SeccionIndice | null {
  let parte: SeccionIndice | null = null
  for (const s of indice) {
    if (s.nivel === 1) parte = s
    if (s.id === id) return s.nivel === 1 ? null : parte
  }
  return null
}

export const minutosDeLectura = (palabras: number) => Math.max(1, Math.round(palabras / 200))

// Claves de imagen -> id del archivo que las sirve.
export async function imagenesDe(documentoId: string): Promise<Record<string, string>> {
  const { data } = await createClient()
    .from('tr_archivos').select('id, nombre').eq('documento_id', documentoId).eq('de_pagina', true)
  const mapa: Record<string, string> = {}
  for (const a of data ?? []) mapa[(a.nombre as string).replace(/\.[^.]+$/, '')] = a.id as string
  return mapa
}

export const rutaImagen = (id: string) => `/api/manuales/imagen/${id}`
