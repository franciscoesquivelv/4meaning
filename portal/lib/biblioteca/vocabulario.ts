// El vocabulario de la biblioteca. Las claves son las que guarda la base
// (`tr_documentos`, migracion 20261215_0900); los rotulos son lo unico que se
// ve. Un cambio de rotulo no toca la base, un cambio de clave si.

export const MOMENTOS = [
  { id: 'venta',        rotulo: 'Venta' },
  { id: 'contratacion', rotulo: 'Contratación' },
  { id: 'preparacion',  rotulo: 'Preparación' },
  { id: 'retiro',       rotulo: 'El retiro' },
  { id: 'entrega',      rotulo: 'Entrega' },
  { id: 'seguimiento',  rotulo: 'Seguimiento' },
  { id: 'todo_el_ano',  rotulo: 'Todo el año' },
] as const

export const ESTADOS = [
  { id: 'vigente',       rotulo: 'Vigente' },
  { id: 'por_revisar',   rotulo: 'Por revisar' },
  { id: 'por_rehacer',   rotulo: 'Por rehacer' },
  { id: 'por_completar', rotulo: 'Por completar' },
  { id: 'historico',     rotulo: 'Histórico' },
] as const

export const AUDIENCIAS = [
  { id: 'direccion', rotulo: 'Dirección' },
  { id: 'equipo',    rotulo: 'Equipo' },
  { id: 'pareja',    rotulo: 'Pareja' },
] as const

export const FORMAS = [
  { id: 'archivo',    rotulo: 'Archivo' },
  { id: 'pagina',     rotulo: 'Página' },
  { id: 'plantilla',  rotulo: 'Plantilla' },
  { id: 'generador',  rotulo: 'Se genera en el portal' },
  { id: 'dato',       rotulo: 'Datos, viven en su tabla' },
  { id: 'enlace',     rotulo: 'Enlace' },
] as const

export const SENSIBLES = [
  { id: 'datos_personales',  rotulo: 'Datos de personas' },
  { id: 'datos_de_pago',     rotulo: 'Datos de pago' },
  { id: 'firmas',            rotulo: 'Firmas' },
  { id: 'precios',           rotulo: 'Precios' },
  { id: 'sorpresas',         rotulo: 'Sorpresas del retiro' },
  { id: 'derechos_de_autor', rotulo: 'Derechos de terceros' },
] as const

export type IdMomento = (typeof MOMENTOS)[number]['id']
export type IdEstado = (typeof ESTADOS)[number]['id']
export type IdAudiencia = (typeof AUDIENCIAS)[number]['id']
export type IdForma = (typeof FORMAS)[number]['id']
export type IdSensible = (typeof SENSIBLES)[number]['id']

export type Ficha = {
  id: string
  slug: string
  titulo: string
  resumen: string | null
  tipo: string | null
  momento: IdMomento
  forma: IdForma
  audiencia: IdAudiencia
  estado: IdEstado
  sensible: IdSensible[]
  ubicacion_original: string | null
  nota: string | null
  fecha_documento: string | null
  en_manual: 'si' | 'parcial' | 'no' | null
  orden: number
  created_at: string
  updated_at: string
}

export type Archivo = {
  id: string
  documento_id: string
  nombre: string
  mime: string | null
  peso_bytes: number | null
  version_etiqueta: string | null
  es_pdf_oficial: boolean
  created_at: string
}

type ConId = { id: string; rotulo: string }
const rotuloDe = (lista: readonly ConId[], id: string | null | undefined, vacio = '') =>
  lista.find(x => x.id === id)?.rotulo ?? vacio

export const rotuloMomento = (id: string) => rotuloDe(MOMENTOS, id, id)
export const rotuloEstado = (id: string) => rotuloDe(ESTADOS, id, id)
export const rotuloAudiencia = (id: string) => rotuloDe(AUDIENCIAS, id, id)
export const rotuloForma = (id: string) => rotuloDe(FORMAS, id, id)
export const rotuloSensible = (id: string) => rotuloDe(SENSIBLES, id, id)

export function esMomento(v: unknown): v is IdMomento {
  return MOMENTOS.some(m => m.id === v)
}
export function esEstado(v: unknown): v is IdEstado {
  return ESTADOS.some(m => m.id === v)
}
export function esAudiencia(v: unknown): v is IdAudiencia {
  return AUDIENCIAS.some(m => m.id === v)
}
export function esForma(v: unknown): v is IdForma {
  return FORMAS.some(m => m.id === v)
}
export function esSensible(v: unknown): v is IdSensible {
  return SENSIBLES.some(m => m.id === v)
}

// Del titulo a una direccion: sin acentos, sin simbolos, con guiones.
export function slugDe(titulo: string): string {
  return titulo
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function pesoLegible(bytes: number | null | undefined): string {
  if (bytes == null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
