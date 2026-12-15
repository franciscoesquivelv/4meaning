import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

// CIFRADO DE LAS CONTRASENAS. AES-256-GCM, en el servidor de la app.
//
// La clave vive en la variable de entorno CONTRASENAS_CLAVE (32 bytes en
// base64) y NO en la base. Quien lea la tabla `tr_contrasenas`, aun con la
// llave de servicio de Supabase, ve solo texto cifrado.
//
// Cada valor se guarda como  v1.<iv>.<etiqueta>.<texto>  (base64url). El
// prefijo v1 deja la puerta abierta a rotar la clave sin perder lo guardado.
//
// El identificador de la fila y el nombre del campo entran como datos
// autenticados (AAD): un texto cifrado copiado de una fila a otra, o del
// campo "secreto" al de "notas", no descifra. Sin esto, quien pudiera
// escribir en la base podria cruzar valores entre filas con distinta
// audiencia.
//
// ESTE ARCHIVO SOLO SE IMPORTA DESDE EL SERVIDOR (acciones y rutas). Si una
// pantalla de cliente lo importara, el bundle fallaria al compilar porque
// usa `node:crypto`: es deliberado.

export class SinClave extends Error {
  constructor() {
    super('Falta la clave de cifrado de las contraseñas.')
    this.name = 'SinClave'
  }
}

export class ValorIlegible extends Error {
  constructor() {
    super('No se pudo descifrar el valor.')
    this.name = 'ValorIlegible'
  }
}

export type Campo = 'secreto' | 'notas'

function clave(): Buffer {
  const crudo = process.env.CONTRASENAS_CLAVE
  if (!crudo) throw new SinClave()
  const k = Buffer.from(crudo, 'base64')
  if (k.length !== 32) throw new SinClave()
  return k
}

const FORMATO = /^v1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/

const aad = (id: string, campo: Campo) => Buffer.from(`${id}:${campo}`, 'utf8')

export function cifrar(texto: string, id: string, campo: Campo): string {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', clave(), iv)
  c.setAAD(aad(id, campo))
  const cifrado = Buffer.concat([c.update(texto, 'utf8'), c.final()])
  const etiqueta = c.getAuthTag()
  return ['v1', iv.toString('base64url'), etiqueta.toString('base64url'), cifrado.toString('base64url')].join('.')
}

export function descifrar(valor: string, id: string, campo: Campo): string {
  const m = FORMATO.exec(valor)
  if (!m) throw new ValorIlegible()
  try {
    const d = createDecipheriv('aes-256-gcm', clave(), Buffer.from(m[1], 'base64url'))
    d.setAAD(aad(id, campo))
    d.setAuthTag(Buffer.from(m[2], 'base64url'))
    return Buffer.concat([d.update(Buffer.from(m[3], 'base64url')), d.final()]).toString('utf8')
  } catch (e) {
    if (e instanceof SinClave) throw e
    throw new ValorIlegible()
  }
}

// La clave esta puesta y tiene el largo correcto. Sirve para avisar en
// pantalla antes de que alguien escriba una contrasena que no se podria guardar.
export function hayClave(): boolean {
  try { clave(); return true } catch { return false }
}
