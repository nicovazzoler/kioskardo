import { useState, type FormEvent } from 'react'
import { formatearCantidad, parsearCantidad, redondearGramos } from '../../lib/cantidad'
import { claseSegmento } from '../../lib/estilos'
import type { MovimientoStockCrear, Producto } from '../../lib/modelos'
import { moverStock } from '../../lib/productos'
import { UltimosMovimientos } from './UltimosMovimientos'

type Motivo = MovimientoStockCrear['motivo']

const ACCIONES: { motivo: Motivo; nombre: string; signo: string; pregunta: string }[] = [
  { motivo: 'compra', nombre: 'Compra', signo: '+', pregunta: 'Cuántos entraron' },
  { motivo: 'merma', nombre: 'Merma', signo: '−', pregunta: 'Cuántos se perdieron o rompieron' },
  { motivo: 'ajuste', nombre: 'Ajuste', signo: '=', pregunta: 'Cuántos hay realmente' },
]

export function AjusteStock({ producto }: { producto: Producto }) {
  const [motivo, setMotivo] = useState<Motivo>('compra')
  const [texto, setTexto] = useState('')
  const [cargado, setCargado] = useState(false)

  const cantidad = parsearCantidad(texto, producto.unidad)
  const accion = ACCIONES.find((a) => a.motivo === motivo)!
  const bajo = producto.stock <= 0 || producto.stock <= producto.stock_minimo
  const sumar = (delta: number) => setTexto(String(redondearGramos(Math.max(0, (cantidad ?? 0) + delta))).replace('.', ','))

  const confirmar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (cantidad === null) return
    await moverStock(producto, motivo, cantidad)
    setTexto('')
    setCargado(true)
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-tenue">En stock</p>
          <p key={producto.stock} className={`animate-pulso text-[52px] leading-none font-extrabold tracking-tight ${bajo ? 'text-damasco' : ''}`}>
            {formatearCantidad(producto.stock, producto.unidad)}
          </p>
        </div>
        {producto.stock_minimo > 0 && (
          <p className="pb-1.5 text-right text-[13px] text-tenue">Avisa con menos de {formatearCantidad(producto.stock_minimo, producto.unidad)}</p>
        )}
      </div>

      {/* Un form aparte (no anidado en el del producto) para que Enter confirme solo el movimiento. */}
      <form onSubmit={confirmar} className="flex flex-col gap-2.5">
        <p className="text-xs text-tenue">Cargar movimiento</p>
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-fondo p-1">
          {ACCIONES.map((a) => (
            <button
              key={a.motivo}
              type="button"
              onClick={() => {
                setMotivo(a.motivo)
                setCargado(false)
              }}
              aria-pressed={motivo === a.motivo}
              className={claseSegmento(motivo === a.motivo)}
            >
              {a.nombre}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={() => sumar(-1)} aria-label="Restar" className="h-11 w-11 shrink-0 rounded-xl border border-borde text-xl hover:bg-elevado">
            −
          </button>
          <label className="flex min-w-0 flex-1 items-baseline justify-center gap-1.5 text-[26px] font-extrabold">
            <span className="text-tenue">{accion.signo}</span>
            <input
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value)
                setCargado(false)
              }}
              inputMode="decimal"
              placeholder="0"
              aria-label={accion.pregunta}
              className="w-20 min-w-0 bg-transparent text-center outline-none placeholder:text-apagado"
            />
          </label>
          <button type="button" onClick={() => sumar(1)} aria-label="Sumar" className="h-11 w-11 shrink-0 rounded-xl border border-borde text-xl hover:bg-elevado">
            +
          </button>
        </div>
        <button
          type="submit"
          disabled={cantidad === null && !cargado}
          className={`h-11 rounded-full bg-elevado text-sm font-bold hover:bg-borde disabled:opacity-40 ${cargado ? 'text-acento' : ''}`}
        >
          {cargado ? <span className="inline-block animate-pop">Cargado</span> : `Cargar ${accion.nombre.toLowerCase()}`}
        </button>
      </form>

      <UltimosMovimientos producto={producto} />
    </section>
  )
}
