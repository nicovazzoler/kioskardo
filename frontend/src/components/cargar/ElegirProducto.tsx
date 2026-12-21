import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../lib/db'
import { formatearPesosCorto } from '../../lib/dinero'
import { claseInput } from '../../lib/estilos'
import type { Producto } from '../../lib/modelos'
import { normalizar } from '../../lib/texto'
import { Modal } from '../Modal'

interface Props {
  titulo: string
  // Los que ya están en uso no se ofrecen.
  excluir?: Set<string>
  sugerencia?: string
  alElegir: (producto: Producto) => void
  alCerrar: () => void
}

export function ElegirProducto({ titulo, excluir, sugerencia, alElegir, alCerrar }: Props) {
  const [busqueda, setBusqueda] = useState('')
  const productos = useLiveQuery(() => db.productos.filter((p) => p.activo && !p.precio_libre).toArray(), []) ?? []
  const texto = normalizar(busqueda)
  const visibles = productos
    .filter((p) => !excluir?.has(p.id) && (!texto || normalizar(p.nombre).includes(texto) || p.codigo_barras?.includes(texto)))
    .toSorted((a, b) => a.nombre.localeCompare(b.nombre))
    .slice(0, 40)

  return (
    <Modal titulo={titulo} alCerrar={alCerrar}>
      <div className="flex min-h-0 flex-col gap-3 px-7 pb-6">
        {sugerencia && <p className="font-mono text-sm text-tenue">En la lista: {sugerencia}</p>}
        <input
          autoFocus
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscá por nombre o código"
          aria-label="Buscar producto"
          className={claseInput()}
        />
        <ul className="-mx-2 flex min-h-0 flex-col overflow-y-auto">
          {visibles.map((producto) => (
            <li key={producto.id}>
              <button
                type="button"
                onClick={() => alElegir(producto)}
                className="flex min-h-11 w-full items-baseline gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-elevado hover:text-acento"
              >
                <span className="min-w-0 shrink break-words">{producto.nombre}</span>
                <span aria-hidden="true" className="puntos" />
                <span className="shrink-0 font-mono text-sm text-tenue">{formatearPesosCorto(producto.precio_venta)}</span>
              </button>
            </li>
          ))}
          {visibles.length === 0 && <li className="px-2 py-3 text-sm text-tenue">No hay productos con ese nombre.</li>}
        </ul>
      </div>
    </Modal>
  )
}
