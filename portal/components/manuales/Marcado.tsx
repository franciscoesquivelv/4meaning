import { Fragment } from 'react'
import { trozos, type Bloque } from '@/lib/manuales/marcado'
import { AVISO, TARJETA, TD, TH, VACIO } from '@/lib/estilos/oficina'

// Dibuja las paginas de un manual. No tiene estado ni importa nada del
// servidor: lo usan el lector, la vista previa del editor y la impresion, y
// los tres tienen que verse igual.
//
// `imagen` traduce la clave de una imagen a la ruta que la sirve (o null si no
// existe, y entonces se avisa en vez de dejar un hueco).

export function Texto({ texto }: { texto: string }) {
  return (
    <>
      {trozos(texto).map((t, i) =>
        t.negrita ? <strong key={i} className="font-semibold">{t.texto}</strong> : <Fragment key={i}>{t.texto}</Fragment>,
      )}
    </>
  )
}

const PARRAFO = 'text-base leading-relaxed text-ink'

function Tabla({ b }: { b: Extract<Bloque, { t: 'tabla' }> }) {
  const columnas = Math.max(...b.filas.map(f => f.length))
  const total = b.anchos ? b.anchos.reduce((a, x) => a + x, 0) : 0
  const filas = b.ficha ? b.filas : b.filas.slice(1)
  const encabezado = b.ficha ? null : b.filas[0]
  return (
    <div className="my-5 overflow-x-auto rounded-marca border border-line bg-paper">
      <table className={`w-full text-left ${columnas > 2 ? 'min-w-[36rem]' : ''}`}>
        {b.anchos && (
          <colgroup>
            {b.anchos.map((a, i) => <col key={i} style={{ width: `${(a / total) * 100}%` }} />)}
          </colgroup>
        )}
        {encabezado && (
          <thead>
            <tr>{encabezado.map((c, i) => <th key={i} className={TH}><Texto texto={c} /></th>)}</tr>
          </thead>
        )}
        <tbody>
          {filas.map((f, i) => (
            <tr key={i} className="align-top">
              {Array.from({ length: columnas }, (_, j) => (
                b.ficha && j === 0
                  ? <th key={j} scope="row" className={`${TD} bg-paper-2 font-medium text-gray-ui whitespace-nowrap`}>{f[j] ?? ''}</th>
                  : <td key={j} className={TD}><Texto texto={f[j] ?? ''} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Caja({ b, imagen }: { b: Extract<Bloque, { t: 'caja' }>; imagen: (clave: string) => string | null }) {
  const dentro = <Marcado bloques={b.bloques} imagen={imagen} />
  if (b.tipo === 'cuidar') {
    return (
      <aside className={`${AVISO} my-5`} aria-label="Cuidar">
        <p className="text-xs font-semibold uppercase tracking-wider text-alerta mb-1.5">{b.titulo || 'Cuidar'}</p>
        <div className="space-y-2">{dentro}</div>
      </aside>
    )
  }
  if (b.tipo === 'pendiente') {
    return (
      <aside className={`${VACIO} my-5`} aria-label="Por completar">
        <p className="text-xs font-semibold uppercase tracking-wider text-terra-ui mb-1.5">{b.titulo || 'Por completar'}</p>
        <div className="space-y-2">{dentro}</div>
      </aside>
    )
  }
  return (
    <aside className={`${TARJETA} my-5 p-4`}>
      {b.titulo && <p className="text-xs font-semibold uppercase tracking-wider text-gray-ui mb-1.5">{b.titulo}</p>}
      <div className="space-y-2">{dentro}</div>
    </aside>
  )
}

export function Marcado({ bloques, imagen }: { bloques: Bloque[]; imagen: (clave: string) => string | null }) {
  return (
    <>
      {bloques.map((b, i) => {
        switch (b.t) {
          case 'subtitulo':
            // En el lector el titulo de la seccion es el h1, asi que los subtitulos son h2 y h3.
            return b.nivel === 3
              ? <h2 key={i} className="text-lg font-semibold tracking-tight text-ink mt-8 mb-2 first:mt-0 break-after-avoid">{b.texto}</h2>
              : <h3 key={i} className="text-sm font-semibold text-ink mt-6 mb-1.5 break-after-avoid">{b.texto}</h3>
          case 'parrafo':
            return <p key={i} className={`${PARRAFO} my-3`}><Texto texto={b.texto} /></p>
          case 'guion':
            return (
              <div key={i} role="group" aria-label="Guion, se dice en voz alta"
                className="my-4 border-l-[3px] border-l-dom pl-4 space-y-2.5">
                {b.lineas.some(l => l.li)
                  ? agruparGuion(b.lineas).map((g, k) => g.li
                    ? <ul key={k} className="list-disc pl-5 space-y-1">{g.textos.map((t, n) => <li key={n} className={PARRAFO}><Texto texto={t} /></li>)}</ul>
                    : <p key={k} className={PARRAFO}><Texto texto={g.textos[0]} /></p>)
                  : b.lineas.map((l, k) => <p key={k} className={PARRAFO}><Texto texto={l.texto} /></p>)}
              </div>
            )
          case 'carta':
            return (
              <div key={i} className="my-5 pl-6 pr-2 space-y-2.5 font-cormorant italic text-lg leading-relaxed text-ink">
                {b.parrafos.map((p, k) => <p key={k}><Texto texto={p} /></p>)}
              </div>
            )
          case 'pista':
            return <p key={i} className="my-3 pl-4 text-sm italic text-dom"><Texto texto={b.texto} /></p>
          case 'lista':
            return b.ordenada
              ? <ol key={i} className="my-3 list-decimal pl-6 space-y-1">{b.items.map((t, k) => <li key={k} className={PARRAFO}><Texto texto={t} /></li>)}</ol>
              : <ul key={i} className="my-3 list-disc pl-6 space-y-1">{b.items.map((t, k) => <li key={k} className={PARRAFO}><Texto texto={t} /></li>)}</ul>
          case 'tabla':
            return <Tabla key={i} b={b} />
          case 'caja':
            return <Caja key={i} b={b} imagen={imagen} />
          case 'imagen': {
            const src = imagen(b.clave)
            return src
              // eslint-disable-next-line @next/next/no-img-element
              ? <img key={i} src={src} alt="Gráfica del manual" loading="lazy" decoding="async"
                  className="my-5 mx-auto h-auto max-w-full rounded-marca border border-line" style={{ maxWidth: `min(100%, ${b.ancho}in)` }} />
              : <p key={i} className="my-3 text-xs text-gray-ui">Falta la imagen «{b.clave}».</p>
          }
        }
      })}
    </>
  )
}

// Las viñetas seguidas dentro de un guion forman una sola lista.
function agruparGuion(lineas: { li: boolean; texto: string }[]) {
  const grupos: { li: boolean; textos: string[] }[] = []
  for (const l of lineas) {
    const ultimo = grupos[grupos.length - 1]
    if (l.li && ultimo?.li) ultimo.textos.push(l.texto)
    else grupos.push({ li: l.li, textos: [l.texto] })
  }
  return grupos
}
