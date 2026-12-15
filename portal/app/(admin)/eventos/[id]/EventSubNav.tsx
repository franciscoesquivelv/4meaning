'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { retiroTerminado } from '@/lib/participante/tiempo'
import {
  BARRA_WORKSPACE, ROTULO_BARRA, entradaWorkspace,
  MENU_PANEL, menuEntrada, menuTitulo, MENU_NOTA,
  PASTILLA_NEUTRA, PASTILLA_MARCA, PASTILLA_CURSO,
  PASTILLA_BIEN, PASTILLA_ALERTA,
} from '@/lib/estilos/oficina'

// ── LA BARRA DEL EVENTO ─────────────────────────────────────────
//
// ANTES: doce destinos en una fila plana, con DOS `overflow-x-auto` y un
// degradado de desvanecido encima. Ese degradado es la confesion: el propio
// codigo sabia que no cabian. Lo que se caia del borde derecho era Operacion,
// que es justo la pantalla que se necesita con gente en la sala. Y habia dos
// secciones vivas, Formularios y Documentos, sin una sola entrada aqui: solo
// se llegaba a ellas desde ellas mismas.
//
// AHORA: cinco entradas ordenadas por el tiempo del evento, que es la unica
// secuencia que contesta "y ahora que hago". Se lee de izquierda a derecha
// como se vive un retiro:
//
//   Resumen . Parejas . Preparacion . La sala . Entregas
//
// Los dos MODOS no son secciones y por eso no viven dentro de ningun grupo:
// van a la derecha, separados. "Modo operacion" es lo que se abre con la
// gente enfrente, asi que conserva el unico control de peso alto de la barra.
// "Ver como la pareja" es lo que ve la pareja, no lo que hace el equipo:
// meterlo entre las secciones de trabajo era decirle al equipo que es una
// tarea suya, y no lo es.
//
// La agrupacion no se invento aqui. Ya estaba escrita en el repositorio y se
// habia tirado: `components/AdminNav.tsx` agrupaba estos mismos destinos en
// Preparacion / Contenido / Ejecucion desde el 2026-04-29, en un componente
// que ningun archivo importaba. Ese archivo se borro y su agrupacion revive
// aqui, corregida: el eje ya no es el tipo de trabajo, es el momento.
//
// REGLA QUE ESTA BARRA NO PUEDE VOLVER A ROMPER: si necesita
// `overflow-x-auto`, no cabe, y si no cabe hay que quitar, no hacer scroll.

// Los ROTULOS no se tocan: son de Sora. Lo que cambia es de que color se
// pintan. Eran cinco pares del arcoiris de Tailwind (blue, amber, emerald,
// red, slate), ninguno de la paleta de la marca, y el de "Cancelado" daba
// `text-red-500` sobre `bg-red-100`.
//
// Ahora los cinco salen de las pastillas de `lib/estilos/oficina.ts`, que
// llevan la senal en el filete y en el texto y no en el relleno. Eso no es
// una preferencia: `--gray-ui` y `--terra-ui` estan calibrados EXACTAMENTE
// en 4.5 sobre papel, asi que cualquier relleno tintado con su propio color
// los hunde por debajo del minimo (medido: 4.19 al 6%, 3.59 al 18%).
//
// "Confirmado" se pinta con `dom`, o sea con el color de la marca: es el
// estado en que el evento ya es nuestro. Contrastes sobre papel: prospecto
// 4.93, confirmado 13.15, en preparacion 4.93, ejecutado 5.48, cancelado 7.39.
const PIPELINE_LABELS: Record<string, { label: string; cls: string }> = {
  prospecto:      { label: 'Prospecto',      cls: PASTILLA_NEUTRA },
  confirmado:     { label: 'Confirmado',      cls: PASTILLA_MARCA },
  en_preparacion: { label: 'En preparación', cls: PASTILLA_CURSO },
  ejecutado:      { label: 'Ejecutado',       cls: PASTILLA_BIEN },
  cancelado:      { label: 'Cancelado',       cls: PASTILLA_ALERTA },
}

type Destino = { href: string; label: string; nota: string }
type Grupo = { id: string; label: string; destinos: Destino[] }

interface Props {
  eventId: string
  eventName: string
  pipelineStatus: string
  fechaFin: string | null
  esPrueba?: boolean
}

export default function EventSubNav({ eventId, eventName, pipelineStatus, fechaFin, esPrueba }: Props) {
  const pathname = usePathname()
  const [abierto, setAbierto] = useState<string | null>(null)
  const barra = useRef<HTMLDivElement>(null)

  // El menu abierto se cierra al navegar. Sin esto queda flotando sobre la
  // pantalla nueva y tapa lo primero que la persona vino a leer.
  useEffect(() => { setAbierto(null) }, [pathname])

  useEffect(() => {
    if (!abierto) return
    function fuera(e: MouseEvent) {
      if (barra.current && !barra.current.contains(e.target as Node)) setAbierto(null)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setAbierto(null)
    }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', escape)
    }
  }, [abierto])

  const base = `/eventos/${eventId}`

  const GRUPOS: Grupo[] = [
    {
      id: 'parejas',
      label: 'Parejas',
      destinos: [
        { href: `${base}/familias`,    label: 'Familias',    nota: 'Quiénes vienen, con quién y en qué habitación' },
        { href: `${base}/acuerdos`,    label: 'Acuerdos',    nota: 'Lo que cada pareja tiene que firmar' },
        { href: `${base}/formularios`, label: 'Formularios', nota: 'La historia que cada familia nos contó' },
      ],
    },
    {
      id: 'preparacion',
      label: 'Preparación',
      destinos: [
        { href: `${base}/checklist`,   label: 'Checklist',   nota: 'Lo que falta por hacer, fase por fase' },
        { href: `${base}/equipo`,      label: 'Equipo',      nota: 'Quién acompaña este retiro' },
        { href: `${base}/materiales`,  label: 'Materiales',  nota: 'Lo que se imprime y se lleva' },
        { href: `${base}/liberaciones`, label: 'Material para parejas', nota: 'Lo de la biblioteca que este evento libera a sus parejas' },
        { href: `${base}/documentos`,  label: 'Documentos',  nota: 'Archivos que la pareja abre desde su app' },
      ],
    },
    {
      id: 'sala',
      label: 'La sala',
      destinos: [
        { href: `${base}/itinerario`,  label: 'Itinerario',  nota: 'Qué pasa cada día y a qué hora' },
        { href: `${base}/contenido`,   label: 'Contenido',   nota: 'Los bloques que se activan durante el retiro' },
        { href: `${base}/avisos`,      label: 'Avisos',      nota: 'Lo que se le anuncia al grupo' },
      ],
    },
  ]

  // ENTREGAS SOLO CUANDO YA HAY ALGO QUE ENTREGAR. Antes del retiro la
  // pantalla existe pero no tiene materia: son doce filas en "Pendiente"
  // sobre un Storybook que nadie ha empezado. Sigue alcanzable desde el
  // panel de Acciones del Resumen para quien necesite fijar fechas antes.
  const yaPaso = retiroTerminado(fechaFin) || pipelineStatus === 'ejecutado'

  const pipeline = PIPELINE_LABELS[pipelineStatus] ?? PIPELINE_LABELS.prospecto

  const esActivo = (href: string) => pathname === href || pathname.startsWith(href + '/')

  const claseEntrada = entradaWorkspace

  return (
    <div ref={barra} className={BARRA_WORKSPACE}>
      {/* El nombre del evento. El enlace de vuelta a Eventos salio de aqui:
          la barra de arriba ya lo tiene, y era el mismo destino dos veces.

          CEDE EL ESPACIO ANTES QUE LA NAVEGACION. Sin esto, en una ventana de
          menos de 885px lo que se salia del borde era "Modo operacion", y como
          esta barra ya no tiene `overflow-x-auto`, salirse significa quedar
          INALCANZABLE, no quedar a un scroll. Medido en vivo: la barra pedia
          885 y la ventana daba 849. Un rotulo que se acorta es barato; un
          destino al que no se puede llegar, no. */}
      <span className={`${ROTULO_BARRA} truncate min-w-0 shrink`}>
        {eventName}
      </span>

      {/* AMBIENTE DE PRUEBAS. Va antes que el estado del evento y no se oculta
          en ventanas chicas, al reves que el pipeline: el estado comercial es
          repeticion de algo que ya esta en la pagina, y esto no. Nadie deberia
          poder mirar una familia de este evento sin saber que no existe. */}
      {esPrueba && (
        <span
          title="Datos ficticios. Se borran cuando se quiera con borrar_datos_de_prueba()."
          className={`${PASTILLA_ALERTA} uppercase tracking-wider flex-shrink-0`}
        >
          Prueba
        </span>
      )}

      {/* El estado del evento tambien esta en la pagina, debajo. Aqui es
          repeticion, asi que es lo primero que se va cuando falta sitio. */}
      <span className={`hidden lg:inline flex-shrink-0 ${pipeline.cls}`}>
        {pipeline.label}
      </span>

      <nav className="flex items-center gap-1 ml-2">
        <Link href={base} className={claseEntrada(pathname === base)}>
          Resumen
        </Link>

        {GRUPOS.map(grupo => {
          const grupoActivo = grupo.destinos.some(d => esActivo(d.href))
          const estaAbierto = abierto === grupo.id
          return (
            <div key={grupo.id} className="relative">
              <button
                type="button"
                onClick={() => setAbierto(estaAbierto ? null : grupo.id)}
                aria-haspopup="menu"
                aria-expanded={estaAbierto}
                className={claseEntrada(grupoActivo || estaAbierto) + ' inline-flex items-center gap-1 cursor-pointer border-none bg-transparent'}
              >
                {grupo.label}
                <span className="text-[8px] opacity-50">▾</span>
              </button>

              {estaAbierto && (
                <div role="menu" className={MENU_PANEL}>
                  {grupo.destinos.map(d => (
                    <Link
                      key={d.href}
                      href={d.href}
                      role="menuitem"
                      className={menuEntrada(esActivo(d.href))}
                    >
                      <span className={menuTitulo(esActivo(d.href))}>{d.label}</span>
                      {/* La nota era `text-slate-400`, 2.56 sobre blanco: la
                          unica frase que explica a donde lleva cada destino
                          era lo menos legible del menu. Ahora 4.93. */}
                      <span className={MENU_NOTA}>{d.nota}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )
        })}

        {yaPaso && (
          <Link href={`${base}/entregas`} className={claseEntrada(esActivo(`${base}/entregas`))}>
            Entregas
          </Link>
        )}
      </nav>

      {/* Los dos modos. No son secciones: son maneras de mirar el mismo
          evento, y por eso viven separados de los grupos. */}
      <div className="ml-auto flex items-center gap-2 flex-shrink-0">
        <Link
          href={`${base}/preview`}
          title="La app tal como la ve la pareja"
          className={claseEntrada(esActivo(`${base}/preview`))}
        >
          Ver como la pareja
        </Link>
        {/* El unico control de peso alto de la barra, y ahora lo dice en el
            color de la marca: era `bg-slate-900` / `text-white`, o sea el
            gris azulado de fabrica. `paper` sobre `dom` da 13.15 en vino y
            13.09 en teal; el reposo en `text-dom` sobre papel da lo mismo. */}
        <Link
          href={`${base}/operacion`}
          title="Panel en vivo durante el retiro"
          className={
            'text-xs px-3 py-1.5 rounded-md whitespace-nowrap transition-colors ' +
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dom ' +
            'focus-visible:ring-offset-2 focus-visible:ring-offset-paper ' +
            (esActivo(`${base}/operacion`)
              ? 'bg-dom text-paper font-medium hover:bg-dom-deep'
              : 'border border-dom/40 text-dom hover:bg-dom hover:text-paper')
          }
        >
          Modo operación
        </Link>
      </div>
    </div>
  )
}
