import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { FormularioPromo } from '../components/inventario/FormularioPromo'
import { PestanasInventario } from '../components/inventario/PestanasInventario'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { datosCategoria } from '../lib/categorias'
import { db } from '../lib/db'
import { botonPrimario, claseChip } from '../lib/estilos'
import { diaYMes, hoyArgentina } from '../lib/fechas'
import type { Producto, Promo } from '../lib/modelos'
import { describirRegla, estaVigente, usePromos } from '../lib/promos'
import { unirConY } from '../lib/texto'

type Filtro = 'vigentes' | 'resto'
type Formulario = { modo: 'nueva' } | { modo: 'editar'; id: string }

function porQueNoVale(promo: Promo): string {
  if (!promo.activa) return 'Pausada'
  if (promo.productos.length === 0) return 'Sin productos en este local'
  return `Venció el ${diaYMes(promo.hasta!)}`
}

export function PromosPage() {
  const promos = usePromos()
  const productos = useLiveQuery(() => db.productos.toArray(), [])
  const [filtro, setFiltro] = useState<Filtro>('vigentes')
  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const conPanel = useMediaQuery('(min-width: 1024px)')
  const hoy = hoyArgentina()

  const porId = useMemo(() => new Map((productos ?? []).map((p) => [p.id, p])), [productos])
  const vigentes = (promos ?? []).filter((p) => estaVigente(p, hoy))
  const resto = (promos ?? []).filter((p) => !estaVigente(p, hoy))
  const visibles = (filtro === 'vigentes' ? vigentes : resto).toSorted((a, b) => a.nombre.localeCompare(b.nombre))

  const editando = formulario?.modo === 'editar' ? promos?.find((p) => p.id === formulario.id) : undefined
  const formularioAbierto = formulario && (formulario.modo === 'nueva' || editando) && (
    <FormularioPromo comoPanel={conPanel} promo={editando} alCerrar={() => setFormulario(null)} />
  )

  return (
    <div className="flex h-full">
      <section className="flex min-w-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 py-5 md:px-7 md:py-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-0 grow basis-full items-baseline gap-3 md:basis-0">
            <h1 className="text-[26px] font-extrabold tracking-tight">Inventario</h1>
            {promos && <span className="text-sm text-tenue">{vigentes.length} promos vigentes</span>}
          </div>
          <PestanasInventario />
          <button onClick={() => setFormulario({ modo: 'nueva' })} className={`${botonPrimario} h-[42px] px-[18px] text-sm`}>
            Nueva promo
          </button>
        </div>

        <div className="flex gap-2">
          <button onClick={() => setFiltro('vigentes')} aria-pressed={filtro === 'vigentes'} className={claseChip(filtro === 'vigentes')}>
            Vigentes <span className={`font-bold ${filtro === 'vigentes' ? '' : 'text-apagado'}`}>{vigentes.length}</span>
          </button>
          <button onClick={() => setFiltro('resto')} aria-pressed={filtro === 'resto'} className={claseChip(filtro === 'resto')}>
            Pausadas y vencidas <span className={`font-bold ${filtro === 'resto' ? '' : 'text-apagado'}`}>{resto.length}</span>
          </button>
        </div>

        {promos === undefined ? null : visibles.length === 0 ? (
          <div className="animate-sube rounded-[20px] bg-tarjeta px-6 py-10 text-center text-tenue">
            {filtro === 'vigentes' ? (
              <>
                <p className="text-lg font-extrabold text-tinta-suave">No hay promos vigentes.</p>
                <p className="mt-1">Tocá “Nueva promo” para armar un 2x1, un combo o un descuento.</p>
              </>
            ) : (
              <p>No hay promos pausadas ni vencidas.</p>
            )}
          </div>
        ) : (
          <ul className="flex flex-col gap-1">
            {visibles.map((promo, indice) => (
              <FilaPromo
                key={promo.id}
                promo={promo}
                productos={promo.productos.map((p) => porId.get(p.producto_id)).filter((p) => p !== undefined)}
                estado={filtro === 'resto' ? porQueNoVale(promo) : null}
                indice={indice}
                elegida={promo.id === editando?.id}
                alElegir={() => setFormulario({ modo: 'editar', id: promo.id })}
              />
            ))}
          </ul>
        )}
      </section>

      {conPanel && (
        <aside className="w-[360px] shrink-0 overflow-y-auto bg-panel p-6">
          {formularioAbierto || (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-tenue">
              <p className="text-xl font-extrabold tracking-tight text-tinta-suave">Elegí una promo</p>
              <p className="text-sm">Tocala en la lista para editarla, pausarla o cambiarle la fecha.</p>
            </div>
          )}
        </aside>
      )}
      {!conPanel && formularioAbierto}
    </div>
  )
}

interface FilaPromoProps {
  promo: Promo
  productos: Producto[]
  estado: string | null
  indice: number
  elegida: boolean
  alElegir: () => void
}

function FilaPromo({ promo, productos, estado, indice, elegida, alElegir }: FilaPromoProps) {
  const categoria = datosCategoria(productos[0]?.categoria)
  return (
    <li className={indice < 20 ? 'animate-sube' : undefined} style={indice < 20 ? { animationDelay: `${indice * 30}ms` } : undefined}>
      <button
        onClick={alElegir}
        aria-current={elegida}
        className={`flex min-h-[62px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
          elegida ? (categoria?.suave ?? 'bg-tarjeta') : 'hover:bg-tarjeta'
        } ${estado ? 'opacity-60' : ''}`}
      >
        <span className={`h-9 w-1 shrink-0 rounded-full ${categoria?.color ?? 'bg-borde'}`} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{promo.nombre}</span>
          <span className="block truncate text-xs text-tenue">{unirConY(productos.map((p) => p.nombre)) || 'Sin productos'}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className={`rounded-full px-2.5 py-[3px] text-xs font-bold ${categoria ? `${categoria.suave} ${categoria.texto}` : 'bg-elevado text-tinta-suave'}`}>
            {describirRegla(promo)}
          </span>
          <span className="text-xs text-apagado">
            {estado ?? (promo.hasta ? `hasta el ${diaYMes(promo.hasta)}` : 'sin fecha de fin')}
            {promo.todos_los_locales && ' · todos los locales'}
          </span>
        </span>
      </button>
    </li>
  )
}
