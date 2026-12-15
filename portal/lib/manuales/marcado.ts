// EL FORMATO DE LAS PAGINAS.
//
// El texto de cada seccion de un manual se guarda como texto plano en un
// formato corto y legible, no como HTML. Asi se puede corregir a mano, se
// compara linea por linea entre versiones y no arrastra estilos viejos.
//
// Este archivo no depende de React ni del servidor: lo usan el lector, la
// vista previa del editor, la impresion y el buscador.
//
// COMO SE ESCRIBE
//   ### Subtitulo                  (cuatro almohadillas, uno mas pequeno)
//   Un parrafo por linea.          **negritas** con dos asteriscos
//   - Una vineta                   1. Una lista numerada
//   {w:24,76}                      (opcional) anchos de las columnas de la tabla
//   | Columna | Columna |          la primera fila es el encabezado
//   ::guion                        lo que se dice en voz alta; una linea por parrafo,
//   Texto...                       y las lineas que empiezan con "- " son vinetas
//   ::
//   ::carta ... ::                 el texto de una carta, en cursiva
//   ::pista ... ::                 un recordatorio breve para quien conduce
//   ::cuidar ... ::                un momento sensible
//   ::caja Titulo ... ::           un recuadro
//   ::pendiente Titulo ... ::      lo que todavia no esta escrito
//   [imagen clave 4.6]             una imagen de la pagina y su ancho en pulgadas
//
// Las cajas pueden llevar de todo adentro, incluidos guiones. Un "::" solo en
// una linea cierra lo ultimo que se abrio.

export type Bloque =
  | { t: 'subtitulo'; nivel: 3 | 4; texto: string }
  | { t: 'parrafo'; texto: string }
  | { t: 'guion'; lineas: { li: boolean; texto: string }[] }
  | { t: 'carta'; parrafos: string[] }
  | { t: 'pista'; texto: string }
  | { t: 'lista'; ordenada: boolean; items: string[] }
  | { t: 'tabla'; filas: string[][]; anchos: number[] | null; ficha: boolean }
  | { t: 'caja'; tipo: TipoCaja; titulo: string; bloques: Bloque[] }
  | { t: 'imagen'; clave: string; ancho: number }

export type TipoCaja = 'cuidar' | 'caja' | 'pendiente'

const HOJAS = new Set(['guion', 'carta', 'pista'])
const CAJAS = new Set<string>(['cuidar', 'caja', 'pendiente'])

// Las tablas de ficha (Conduce, Duracion, Formato...) no llevan encabezado: la
// primera columna es la etiqueta.
const ETIQUETAS_DE_FICHA = new Set(['Conduce', 'Lugar'])

export type Resultado = { bloques: Bloque[]; avisos: string[] }

export function parsear(cuerpo: string): Resultado {
  const lineas = cuerpo.replace(/\r\n?/g, '\n').split('\n')
  const avisos: string[] = []
  const raiz: Bloque[] = []
  // La pila guarda las cajas abiertas; el destino es siempre la de arriba.
  const pila: { caja: Extract<Bloque, { t: 'caja' }>; desde: number }[] = []
  const destino = () => (pila.length ? pila[pila.length - 1].caja.bloques : raiz)

  let anchos: number[] | null = null
  let i = 0
  while (i < lineas.length) {
    const l = lineas[i]
    const n = i + 1
    let m: RegExpMatchArray | null

    if (l.trim() === '') { i++; continue }

    // ::  (cierra la ultima caja abierta)
    if (l.trim() === '::') {
      if (pila.length) pila.pop()
      else avisos.push(`Línea ${n}: hay un «::» que no cierra nada.`)
      i++; continue
    }

    // ::tipo titulo
    if ((m = l.match(/^::([a-z]+)\s*(.*)$/))) {
      const tipo = m[1]
      const titulo = m[2].trim()
      if (HOJAS.has(tipo)) {
        const dentro: string[] = []
        i++
        let cerrado = false
        while (i < lineas.length) {
          if (lineas[i].trim() === '::') { cerrado = true; i++; break }
          if (lineas[i].trim() !== '') dentro.push(lineas[i].trim())
          i++
        }
        if (!cerrado) avisos.push(`Línea ${n}: el bloque «::${tipo}» no está cerrado con «::».`)
        if (tipo === 'guion') {
          destino().push({
            t: 'guion',
            lineas: dentro.map(x => (x.startsWith('- ') ? { li: true, texto: x.slice(2) } : { li: false, texto: x })),
          })
        } else if (tipo === 'carta') {
          destino().push({ t: 'carta', parrafos: dentro })
        } else {
          destino().push({ t: 'pista', texto: dentro.join(' ') })
        }
        continue
      }
      if (CAJAS.has(tipo)) {
        const caja: Extract<Bloque, { t: 'caja' }> = { t: 'caja', tipo: tipo as TipoCaja, titulo, bloques: [] }
        destino().push(caja)
        pila.push({ caja, desde: n })
        i++; continue
      }
      avisos.push(`Línea ${n}: «::${tipo}» no es un bloque conocido.`)
      i++; continue
    }

    // {w:24,76}
    if ((m = l.match(/^\{w:([\d,]+)\}$/))) {
      anchos = m[1].split(',').map(Number).filter(x => x > 0)
      i++; continue
    }

    // | a | b |
    if (l.startsWith('|')) {
      const filas: string[][] = []
      while (i < lineas.length && lineas[i].startsWith('|')) {
        filas.push(lineas[i].split('|').slice(1, -1).map(c => c.trim()))
        i++
      }
      const ancho = Math.max(...filas.map(f => f.length))
      const ok = anchos && anchos.length === ancho ? anchos : null
      if (anchos && !ok) avisos.push(`Línea ${n}: los anchos {w:…} no coinciden con las ${ancho} columnas de la tabla.`)
      destino().push({ t: 'tabla', filas, anchos: ok, ficha: ETIQUETAS_DE_FICHA.has(filas[0]?.[0] ?? '') })
      anchos = null
      continue
    }

    // [imagen clave 4.6]
    if ((m = l.match(/^\[imagen ([A-Za-z0-9_-]+)(?:\s+([\d.]+))?\]$/))) {
      destino().push({ t: 'imagen', clave: m[1], ancho: m[2] ? Number(m[2]) : 4.6 })
      i++; continue
    }

    // ### y ####
    if ((m = l.match(/^(#{1,4}) (.+)$/))) {
      if (m[1].length < 3) avisos.push(`Línea ${n}: los títulos de una o dos almohadillas son secciones nuevas; aquí se usan tres o cuatro.`)
      destino().push({ t: 'subtitulo', nivel: m[1].length >= 4 ? 4 : 3, texto: m[2].trim() })
      i++; continue
    }

    // - viñetas
    if (l.startsWith('- ')) {
      const items: string[] = []
      while (i < lineas.length && lineas[i].startsWith('- ')) { items.push(lineas[i].slice(2).trim()); i++ }
      destino().push({ t: 'lista', ordenada: false, items })
      continue
    }

    // 1. numeradas
    if (/^\d+\. /.test(l)) {
      const items: string[] = []
      while (i < lineas.length && /^\d+\. /.test(lineas[i])) { items.push(lineas[i].replace(/^\d+\. /, '').trim()); i++ }
      destino().push({ t: 'lista', ordenada: true, items })
      continue
    }

    destino().push({ t: 'parrafo', texto: l.trim() })
    i++
  }

  for (const abierta of pila) {
    avisos.push(`Línea ${abierta.desde}: la caja «::${abierta.caja.tipo}» no está cerrada con «::».`)
  }
  return { bloques: raiz, avisos }
}

// ── Inline ──────────────────────────────────────────────────
// Solo **negritas**. Devuelve trozos para que quien dibuja decida como.
export function trozos(texto: string): { negrita: boolean; texto: string }[] {
  return texto.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(p =>
    p.startsWith('**') && p.endsWith('**') && p.length > 4
      ? { negrita: true, texto: p.slice(2, -2) }
      : { negrita: false, texto: p },
  )
}

// ── Texto plano, para buscar ────────────────────────────────
// Lo que una persona leeria, sin las marcas. El buscador compara contra esto.
export function aTextoPlano(cuerpo: string): string {
  const { bloques } = parsear(cuerpo)
  const salida: string[] = []
  const quita = (t: string) => t.replace(/\*\*/g, '')
  const recorre = (bs: Bloque[]) => {
    for (const b of bs) {
      switch (b.t) {
        case 'subtitulo': case 'parrafo': case 'pista': salida.push(quita(b.texto)); break
        case 'guion': b.lineas.forEach(l => salida.push(quita(l.texto))); break
        case 'carta': b.parrafos.forEach(p => salida.push(quita(p))); break
        case 'lista': b.items.forEach(x => salida.push(quita(x))); break
        case 'tabla': b.filas.forEach(f => salida.push(f.map(quita).join(' · '))); break
        case 'caja': if (b.titulo) salida.push(b.titulo); recorre(b.bloques); break
        case 'imagen': break
      }
    }
  }
  recorre(bloques)
  return salida.join('\n')
}

// Claves de imagen que menciona un texto, para saber cuales hay que resolver.
export function clavesDeImagen(cuerpo: string): string[] {
  const claves = new Set<string>()
  const re = /^\[imagen ([A-Za-z0-9_-]+)(?:\s+[\d.]+)?\]$/gm
  let m: RegExpExecArray | null
  while ((m = re.exec(cuerpo))) claves.add(m[1])
  return Array.from(claves)
}

// Sin acentos ni mayusculas: "guion" encuentra "Guión".
export const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Igual que `plano`, pero conserva el largo del texto: asi la posicion donde
// aparece la consulta en el plano es la misma en el texto original.
function planoDelMismoLargo(s: string): string {
  let salida = ''
  for (const c of s) {
    const p = plano(c)
    salida += p.length === c.length ? p : (c.toLowerCase().length === c.length ? c.toLowerCase() : c)
  }
  return salida
}

// Un trozo del texto alrededor de la primera coincidencia, partido en lo de
// antes, lo encontrado y lo de despues, para resaltarlo en los resultados.
export function fragmento(texto: string, consulta: string, ancho = 90): { antes: string; hit: string; despues: string } | null {
  const q = planoDelMismoLargo(consulta.trim())
  if (!q) return null
  const i = planoDelMismoLargo(texto).indexOf(q)
  if (i < 0) return null
  const ini = Math.max(0, i - ancho)
  const fin = Math.min(texto.length, i + q.length + ancho)
  const limpia = (t: string) => t.replace(/\s+/g, ' ')
  return {
    antes: (ini > 0 ? '…' : '') + limpia(texto.slice(ini, i)),
    hit: limpia(texto.slice(i, i + q.length)),
    despues: limpia(texto.slice(i + q.length, fin)) + (fin < texto.length ? '…' : ''),
  }
}

export const slugDeTitulo = (t: string): string =>
  plano(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'seccion'
