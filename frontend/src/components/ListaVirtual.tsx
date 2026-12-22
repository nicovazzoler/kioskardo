import { useVirtualizer } from '@tanstack/react-virtual'
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

interface Props<T> {
  elementos: T[]
  // El elemento que scrollea: puede tener más cosas arriba de la lista (buscador, filtros).
  contenedor: RefObject<HTMLElement | null>
  clave: (elemento: T) => string
  columnas?: number
  alturaEstimada: number
  claseFila?: string
  // entrando: la fila se dibuja con la lista recién montada, no al scrollear.
  renderizar: (elemento: T, indice: number, entrando: boolean) => ReactNode
}

// Dibuja solo las filas que se ven y unas pocas más: con miles de productos, dibujarlos todos traba el celular.
export function ListaVirtual<T>({ elementos, contenedor, clave, columnas = 1, alturaEstimada, claseFila = '', renderizar }: Props<T>) {
  const lista = useRef<HTMLUListElement>(null)
  const [margen, setMargen] = useState(0)
  const montada = useRef(false)

  // El proyecto no usa el compilador de React, así que este aviso no aplica.
  // oxlint-disable-next-line react/incompatible-library
  const virtual = useVirtualizer({
    count: Math.ceil(elementos.length / columnas),
    getScrollElement: () => contenedor.current,
    estimateSize: () => alturaEstimada,
    getItemKey: (fila) => clave(elementos[fila * columnas]),
    overscan: 6,
    scrollMargin: margen,
  })

  // Lo que hay arriba de la lista cambia de alto con la búsqueda ("N resultados") o el ancho (filtros que se acomodan).
  useLayoutEffect(() => {
    const scroll = contenedor.current
    if (!scroll) return
    const medir = () => {
      if (!lista.current) return
      const arriba = lista.current.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop
      setMargen((antes) => (Math.abs(arriba - antes) > 1 ? arriba : antes))
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(scroll)
    return () => observador.disconnect()
  }, [contenedor, elementos, columnas])

  useEffect(() => {
    montada.current = true
  }, [])

  return (
    <ul ref={lista} className="relative" style={{ height: virtual.getTotalSize() }}>
      {virtual.getVirtualItems().map((fila) => (
        <Fila
          key={fila.key}
          indice={fila.index}
          medir={virtual.measureElement}
          arriba={fila.start - margen}
          clase={claseFila}
          conLaLista={!montada.current}
        >
          {(entrando) =>
            elementos.slice(fila.index * columnas, (fila.index + 1) * columnas).map((elemento, i) => (
              <Fragment key={clave(elemento)}>{renderizar(elemento, fila.index * columnas + i, entrando)}</Fragment>
            ))
          }
        </Fila>
      ))}
    </ul>
  )
}

interface PropsFila {
  indice: number
  medir: (elemento: HTMLElement | null) => void
  arriba: number
  clase: string
  conLaLista: boolean
  children: (entrando: boolean) => ReactNode
}

// Se acuerda si nació con la lista: así un re-render no le saca la animación de entrada a mitad de camino.
function Fila({ indice, medir, arriba, clase, conLaLista, children }: PropsFila) {
  const [entrando] = useState(conLaLista)
  return (
    <li data-index={indice} ref={medir} className={`absolute inset-x-0 top-0 ${clase}`} style={{ transform: `translateY(${arriba}px)` }}>
      {children(entrando)}
    </li>
  )
}
