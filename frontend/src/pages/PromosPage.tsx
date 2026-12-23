import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { FormularioPromo } from '../components/FormularioPromo'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { db } from '../lib/db'
import { accionChica, claseChip, escalon, rotulo } from '../lib/estilos'
import { diaYMes, hoyArgentina } from '../lib/fechas'
import type { Producto, Promo } from '../lib/modelos'
import { describirRegla, estaVigente, usePromos } from '../lib/promos'
import { unirConY } from '../lib/texto'
import { Hola } from './PantallaClientePage'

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
      <section className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 md:px-8 md:py-7">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
          <div className="min-w-0 grow">
            <h1 className="font-display text-6xl leading-none md:text-[72px]">Promos</h1>
            <p className="mt-1 text-sm text-tenue">Así las ve el cliente en su pantalla.</p>
          </div>
          <button onClick={() => setFormulario({ modo: 'nueva' })} className={accionChica}>
            + Promo nueva
          </button>
        </div>

        <div className="flex gap-x-6">
          <button onClick={() => setFiltro('vigentes')} aria-pressed={filtro === 'vigentes'} className={claseChip(filtro === 'vigentes')}>
            Andando <sup className="font-mono text-[11px] not-italic text-tenue">{vigentes.length}</sup>
          </button>
          <button onClick={() => setFiltro('resto')} aria-pressed={filtro === 'resto'} className={claseChip(filtro === 'resto')}>
            Pausadas y vencidas <sup className="font-mono text-[11px] not-italic text-tenue">{resto.length}</sup>
          </button>
        </div>

        {promos === undefined ? null : visibles.length === 0 ? (
          <div className="animate-sube py-10 text-center text-tenue">
            {filtro === 'vigentes' ? (
              <>
                <p className="font-display text-3xl text-tinta-suave italic">No hay promos andando.</p>
                <p className="mt-1">Tocá “Promo nueva” para armar un 2x1, un combo o un descuento.</p>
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
        <aside className="w-[420px] shrink-0 overflow-y-auto px-7 pt-7 pb-6">
          {formularioAbierto || (
            <VistaPantalla />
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

// Como un renglón de la carta que ve el cliente: nombre, puntos y la regla en rojo.
function FilaPromo({ promo, productos, estado, indice, elegida, alElegir }: FilaPromoProps) {
  return (
    <li className={indice < 20 ? 'animate-sube' : undefined} style={indice < 20 ? escalon(indice) : undefined}>
      <button
        onClick={alElegir}
        aria-current={elegida}
        className={`flex w-full flex-col rounded-lg px-2 py-2.5 text-left transition hover:bg-tarjeta ${estado ? 'text-tenue' : ''} ${elegida ? 'text-acento' : ''}`}
      >
        {/* En el celu la regla va abajo del nombre: al costado no entran y cada uno se parte en varios renglones. */}
        <span className={`flex flex-col font-display leading-tight sm:flex-row sm:items-baseline sm:gap-4 ${estado ? 'text-[24px] sm:text-[26px]' : 'text-[28px] sm:text-[32px]'}`}>
          <span className={`min-w-0 break-words ${elegida ? 'italic' : ''}`}>{promo.nombre}</span>
          <span aria-hidden="true" className="puntos max-sm:hidden" />
          <span className={`italic sm:max-w-[45%] sm:shrink-0 sm:text-right ${estado ? '' : 'text-acento'}`}>{describirRegla(promo)}</span>
        </span>
        <span className="mt-0.5 font-mono text-xs text-tenue">
          {unirConY(productos.map((p) => p.nombre)) || 'Sin productos'} · {estado ?? (promo.hasta ? `hasta el ${diaYMes(promo.hasta)}` : 'sin fecha de fin')}
          {promo.todos_los_locales && ' · todos los locales'}
        </span>
      </button>
    </li>
  )
}

// La pantalla del cliente dibujada a 1280×720 y achicada para que entre en el costado.
function VistaPantalla() {
  return (
    <div className="flex h-full animate-sube flex-col justify-center gap-4">
      <div>
        <p className={`${rotulo} text-tenue`}>Así la ve el cliente</p>
        <p className="mt-1 text-sm text-apagado">Tocá una promo para editarla, pausarla o cambiarle la fecha.</p>
      </div>
      <div aria-hidden="true" className="pointer-events-none relative aspect-video w-full overflow-hidden rounded-lg bg-fondo ring-1 ring-linea">
        <div className="absolute top-0 left-0 flex h-[720px] w-[1280px] origin-top-left scale-[0.285] p-12">
          <Hola />
        </div>
      </div>
      <Link to="/pantalla" target="_blank" className={`${accionChica} self-start`}>
        Abrir la pantalla ↗
      </Link>
    </div>
  )
}
