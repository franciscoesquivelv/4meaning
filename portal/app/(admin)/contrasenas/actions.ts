'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { quienEs } from '@/lib/biblioteca/acceso'
import { SinClave, cifrar } from '@/lib/contrasenas/cifrado'
import { dejarRastro, ipDe } from '@/lib/contrasenas/rastro'
import {
  esAudienciaContrasena, esCategoria, urlSegura,
  type IdAudienciaContrasena, type IdCategoria,
} from '@/lib/contrasenas/vocabulario'

// Un server action es un endpoint HTTP. Cada uno comprueba quien es y deja
// que la base decida el resto: se escribe con el cliente de la persona.
//
// La contraseña llega en el cuerpo del formulario (POST), se cifra aqui y se
// guarda cifrada. Nunca viaja en la URL: los mensajes de error se redirigen
// con texto fijo, sin eco de lo escrito.

const MSG_CLAVE = 'Falta la clave de cifrado en el servidor. Sin ella no se pueden guardar contraseñas. Avisar a quien administra el portal.'

function texto(f: FormData, k: string): string | null {
  const v = f.get(k)
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t === '' ? null : t
}

// La contraseña no se recorta: un espacio al final puede ser parte de ella.
function crudo(f: FormData, k: string): string | null {
  const v = f.get(k)
  return typeof v === 'string' && v.trim() !== '' ? v : null
}

type Basicos = {
  nombre: string; categoria: IdCategoria; url: string | null; usuario: string | null
  nota: string | null; audiencia: IdAudienciaContrasena
}
type Lectura = { error: string; basicos?: undefined } | { error?: undefined; basicos: Basicos }

function leer(f: FormData, nivel: 'direccion' | 'equipo'): Lectura {
  const nombre = texto(f, 'nombre')
  if (!nombre) return { error: 'Falta el nombre: qué es esta cuenta o acceso.' }
  const categoria = texto(f, 'categoria')
  if (!esCategoria(categoria)) return { error: 'Falta elegir la categoría.' }
  const url = urlSegura(texto(f, 'url'))
  if (url === 'invalida') return { error: 'El enlace no es válido. Debe empezar con http o https.' }
  const pedida = texto(f, 'audiencia')
  const audiencia: IdAudienciaContrasena = nivel === 'equipo' ? 'equipo' : (esAudienciaContrasena(pedida) ? pedida : 'direccion')
  return { basicos: { nombre, categoria, url, usuario: texto(f, 'usuario'), nota: texto(f, 'nota'), audiencia } }
}

export async function crearContrasena(formData: FormData) {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  const volver = (m: string) => redirect(`/contrasenas/nueva?error=${encodeURIComponent(m)}`)

  const r = leer(formData, quien.nivel)
  if (r.error !== undefined) return volver(r.error)
  const secreto = crudo(formData, 'secreto')
  if (!secreto) return volver('Falta la contraseña.')
  const notas = texto(formData, 'notas_secretas')

  const id = randomUUID()
  let secretoCifrado: string
  let notasCifradas: string | null = null
  try {
    secretoCifrado = cifrar(secreto, id, 'secreto')
    if (notas) notasCifradas = cifrar(notas, id, 'notas')
  } catch (e) {
    return volver(e instanceof SinClave ? MSG_CLAVE : 'No se pudo cifrar.')
  }

  const supabase = createClient()
  const { error } = await supabase.from('tr_contrasenas').insert({
    id, ...r.basicos, secreto: secretoCifrado, notas_secretas: notasCifradas, creado_por: quien.userId,
  })
  if (error) return volver('No se pudo guardar.')

  await dejarRastro(supabase, {
    contrasenaId: id, nombre: r.basicos.nombre, profileId: quien.userId, accion: 'crear', ip: ipDe(headers()),
  })
  revalidatePath('/contrasenas')
  redirect('/contrasenas')
}

export async function guardarContrasena(id: string, formData: FormData) {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  const volver = (m: string) => redirect(`/contrasenas/${id}/editar?error=${encodeURIComponent(m)}`)

  const r = leer(formData, quien.nivel)
  if (r.error !== undefined) return volver(r.error)

  const cambios: Record<string, unknown> = { ...r.basicos }
  const secreto = crudo(formData, 'secreto')
  const notas = texto(formData, 'notas_secretas')
  const quitarNotas = formData.get('quitar_notas') === 'on'
  let tocoSecreto = false

  try {
    if (secreto) {
      cambios.secreto = cifrar(secreto, id, 'secreto')
      cambios.secreto_cambiado_at = new Date().toISOString()
      tocoSecreto = true
    }
    if (notas) { cambios.notas_secretas = cifrar(notas, id, 'notas'); tocoSecreto = true }
    else if (quitarNotas) { cambios.notas_secretas = null; tocoSecreto = true }
  } catch (e) {
    return volver(e instanceof SinClave ? MSG_CLAVE : 'No se pudo cifrar.')
  }

  const supabase = createClient()
  const { data, error } = await supabase.from('tr_contrasenas').update(cambios).eq('id', id).select('id')
  if (error || !data || data.length === 0) {
    return volver('No se pudo guardar. Si es de Dirección, solo Dirección la modifica.')
  }

  if (tocoSecreto) {
    await dejarRastro(supabase, {
      contrasenaId: id, nombre: r.basicos.nombre, profileId: quien.userId, accion: 'cambiar', ip: ipDe(headers()),
    })
  }
  revalidatePath('/contrasenas')
  redirect('/contrasenas')
}

export async function borrarContrasena(id: string) {
  const quien = await quienEs()
  if (!quien) redirect('/login')
  if (quien.nivel !== 'direccion') redirect('/contrasenas')

  const supabase = createClient()
  const { data: borradas } = await supabase.from('tr_contrasenas').delete().eq('id', id).select('nombre')
  if (borradas && borradas.length > 0) {
    // Ya no hay fila a la que atar el rastro: se guarda sin id y con el nombre.
    await dejarRastro(supabase, {
      contrasenaId: null, nombre: borradas[0].nombre, profileId: quien.userId, accion: 'borrar', ip: ipDe(headers()),
    })
  }
  revalidatePath('/contrasenas')
  redirect('/contrasenas')
}
