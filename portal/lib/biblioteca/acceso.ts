import { createClient, createServiceClient } from '@/lib/supabase/server'
import type { IdAudiencia } from './vocabulario'

// Quien es quien en la biblioteca. Direccion = super_admin y admin. Equipo =
// staff. Cualquier otra cosa no tiene nivel, y no ve nada.
//
// Esto SOLO decide que se le muestra a la persona en pantalla. La regla real
// vive en la base (`tr_nivel()` y las politicas de 20261215_0900): una ruta
// que olvidara llamar aqui seguiria sin poder leer ni escribir lo que no le
// toca.
export type Nivel = 'direccion' | 'equipo'

export const BUCKET = 'trascendencia-archivos'
export const LIMITE_BYTES = 50 * 1024 * 1024
export const VIDA_FIRMADA_SEGUNDOS = 300

export async function quienEs(): Promise<{ userId: string; nivel: Nivel } | null> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: perfil } = await supabase
    .from('profiles').select('role').eq('id', user.id).single()
  const rol = perfil?.role
  if (rol === 'super_admin' || rol === 'admin') return { userId: user.id, nivel: 'direccion' }
  if (rol === 'staff') return { userId: user.id, nivel: 'equipo' }
  return null
}

// Lo que cada nivel puede escribir, igual que las politicas de la base.
export function puedeEscribir(nivel: Nivel, audiencia: IdAudiencia): boolean {
  return nivel === 'direccion' || (nivel === 'equipo' && audiencia === 'equipo')
}

export function servicio() {
  return createServiceClient()
}

// Tipos que admite el almacen. Es la misma lista de la migracion: el tope
// real lo pone el bucket, esto permite dar un mensaje util antes de subir.
const TIPOS = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.presentationml.slideshow',
  'image/jpeg', 'image/png', 'image/webp', 'image/svg+xml',
  'text/plain', 'text/markdown', 'text/csv',
  'video/mp4',
])

export function motivoRechazo(mime: string, bytes: number): string | null {
  if (!TIPOS.has(mime)) {
    return 'Tipo de archivo no admitido. Se aceptan PDF, Word, Excel, PowerPoint, imágenes, texto y MP4.'
  }
  if (bytes > LIMITE_BYTES) {
    const mb = Math.round(bytes / 1024 / 1024)
    return `El archivo pesa ${mb} MB y el máximo es 50. Comprimirlo, o dejarlo en el disco y anotar su ubicación en la ficha.`
  }
  return null
}
