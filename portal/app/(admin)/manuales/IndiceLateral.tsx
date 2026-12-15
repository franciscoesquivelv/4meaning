import Link from 'next/link'
import { FOCO } from '@/lib/estilos/oficina'
import type { Parte } from '@/lib/manuales/datos'

// El indice de un manual, agrupado por partes. Se usa a un lado del lector (en
// pantalla ancha) y plegado arriba (en el telefono).
export default function IndiceLateral({
  partes, slugManual, actual,
}: { partes: Parte[]; slugManual: string; actual?: string }) {
  const enlace = (activa: boolean) =>
    `block rounded-md px-3 py-2 text-sm min-h-toque lg:min-h-0 flex items-center ${FOCO} ` +
    (activa ? 'bg-dom/10 text-dom font-medium' : 'text-gray-ui hover:text-ink hover:bg-ink/5')
  return (
    <ul className="space-y-3">
      {partes.map((g, i) => (
        <li key={g.parte?.id ?? `sin-parte-${i}`}>
          {g.parte && (
            <Link href={`/manuales/${slugManual}/${g.parte.slug}`} aria-current={actual === g.parte.slug ? 'page' : undefined}
              className={`block px-3 py-1.5 text-xs font-semibold uppercase tracking-wider ${FOCO} rounded ${actual === g.parte.slug ? 'text-dom' : 'text-ink'}`}>
              {g.parte.titulo}
            </Link>
          )}
          <ul>
            {g.capitulos.map(c => (
              <li key={c.id}>
                <Link href={`/manuales/${slugManual}/${c.slug}`} aria-current={actual === c.slug ? 'page' : undefined} className={enlace(actual === c.slug)}>
                  {c.color && <span aria-hidden className="mr-2 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: `#${c.color}` }} />}
                  <span>{c.titulo}</span>
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
