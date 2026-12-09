import type { Categoria, Producto } from './modelos'
import { normalizar } from './texto'

type Filtrable = Pick<Producto, 'nombre' | 'codigo_barras' | 'categoria'>

// Con algo escrito busca en todo el catálogo, por nombre o, si son números, por código: la
// categoría elegida no lo limita. Sin nada escrito, muestra la categoría.
export function filtrarProductos<T extends Filtrable>(productos: T[], busqueda: string, categoria: Categoria | null): T[] {
  const termino = normalizar(busqueda)
  const soloNumeros = /^\d+$/.test(termino)
  return productos
    .filter((p) =>
      termino
        ? normalizar(p.nombre).includes(termino) || (soloNumeros && !!p.codigo_barras?.includes(termino))
        : categoria === null || p.categoria === categoria,
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
}
