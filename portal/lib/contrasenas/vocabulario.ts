// El vocabulario de las contraseñas. Las claves son las que guarda la base
// (`tr_contrasenas`, migracion 20261215_1000); los rotulos son lo unico que se ve.

export const CATEGORIAS = [
  { id: 'plataforma',  rotulo: 'Plataformas' },
  { id: 'correo',      rotulo: 'Correos' },
  { id: 'redes',       rotulo: 'Redes sociales' },
  { id: 'proveedor',   rotulo: 'Proveedores' },
  { id: 'dispositivo', rotulo: 'Dispositivos y discos' },
  { id: 'otro',        rotulo: 'Otros' },
] as const

export type IdCategoria = typeof CATEGORIAS[number]['id']

export const AUDIENCIAS_CONTRASENA = [
  { id: 'direccion', rotulo: 'Solo Dirección' },
  { id: 'equipo',    rotulo: 'Dirección y equipo' },
] as const

export type IdAudienciaContrasena = typeof AUDIENCIAS_CONTRASENA[number]['id']

export const esCategoria = (x: unknown): x is IdCategoria => CATEGORIAS.some(c => c.id === x)
export const esAudienciaContrasena = (x: unknown): x is IdAudienciaContrasena =>
  AUDIENCIAS_CONTRASENA.some(a => a.id === x)

export const rotuloCategoria = (id: string) => CATEGORIAS.find(c => c.id === id)?.rotulo ?? id
export const rotuloAudienciaContrasena = (id: string) =>
  AUDIENCIAS_CONTRASENA.find(a => a.id === id)?.rotulo ?? id

// Lo que llega a la pantalla. NUNCA incluye el texto cifrado ni el claro.
export type FichaContrasena = {
  id: string
  nombre: string
  categoria: IdCategoria
  url: string | null
  usuario: string | null
  nota: string | null
  audiencia: IdAudienciaContrasena
  tieneNotasSecretas: boolean
  secretoCambiadoAt: string
}

// Solo http y https. Un enlace guardado y mostrado como <a href> con otro
// esquema (javascript:, data:) seria una ejecucion de codigo con un clic.
export function urlSegura(entrada: string | null): string | null | 'invalida' {
  if (!entrada) return null
  const t = entrada.trim()
  if (!t) return null
  const candidata = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`
  try {
    const u = new URL(candidata)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return 'invalida'
    return u.toString()
  } catch {
    return 'invalida'
  }
}
