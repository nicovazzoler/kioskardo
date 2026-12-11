import type { Categoria } from './modelos'

// Los colores son clases de Tailwind escritas enteras: Tailwind solo genera las clases que encuentra así.
export const CATEGORIAS: { valor: Categoria; nombre: string; color: string; suave: string; texto: string }[] = [
  { valor: 'bebidas', nombre: 'Bebidas', color: 'bg-salvia', suave: 'bg-salvia/12', texto: 'text-salvia' },
  { valor: 'golosinas', nombre: 'Golosinas', color: 'bg-rosa', suave: 'bg-rosa/12', texto: 'text-rosa' },
  { valor: 'snacks', nombre: 'Snacks', color: 'bg-manteca', suave: 'bg-manteca/12', texto: 'text-manteca' },
  { valor: 'cigarrillos', nombre: 'Cigarrillos', color: 'bg-lavanda', suave: 'bg-lavanda/12', texto: 'text-lavanda' },
  { valor: 'almacen', nombre: 'Almacén', color: 'bg-damasco', suave: 'bg-damasco/12', texto: 'text-damasco' },
  { valor: 'lacteos', nombre: 'Lácteos', color: 'bg-celeste', suave: 'bg-celeste/12', texto: 'text-celeste' },
  { valor: 'fiambreria', nombre: 'Fiambrería', color: 'bg-durazno', suave: 'bg-durazno/12', texto: 'text-durazno' },
  { valor: 'otros', nombre: 'Otros', color: 'bg-arena', suave: 'bg-arena/12', texto: 'text-arena' },
]

export function datosCategoria(valor: Categoria | null | undefined) {
  return CATEGORIAS.find((c) => c.valor === valor) ?? null
}
