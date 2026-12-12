import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { DetalleResumen } from '../components/caja/DetalleResumen'
import { ListaMovimientos } from '../components/caja/ListaMovimientos'
import { ListaVentas } from '../components/caja/ListaVentas'
import { ModalMovimiento } from '../components/caja/ModalMovimiento'
import { PanelCierre } from '../components/caja/PanelCierre'
import { ResultadoCierre } from '../components/caja/ResultadoCierre'
import { ElegirQuienAtiende } from '../components/turnos/ElegirQuienAtiende'
import { EnElTurno } from '../components/turnos/EnElTurno'
import { AbrirCaja } from '../components/venta/AbrirCaja'
import { Avatar } from '../components/Avatar'
import { Modal } from '../components/Modal'
import { useAhora } from '../hooks/useAhora'
import { elegirQuienAtiende, useAtiende, vendidoPorEmpleado } from '../lib/atiende'
import { cerrarCaja, useCajaAbierta } from '../lib/cajas'
import { db } from '../lib/db'
import { formatearPesosCorto } from '../lib/dinero'
import { useEmpleados } from '../lib/empleados'
import { formatearDia, formatearDuracion, formatearHora, minutosEntre } from '../lib/fechas'
import type { Caja, Presencia, ResumenCaja, TipoMovimientoCaja } from '../lib/modelos'
import { botonPrimario } from '../lib/estilos'
import { colorDePersona } from '../lib/personas'
import { calcularResumen } from '../lib/resumenCaja'

export function CajaPage() {
  const caja = useCajaAbierta()
  // Al cerrar, la caja deja de estar abierta; se guarda una foto para mostrar el resultado.
  const [cierre, setCierre] = useState<Cierre | null>(null)

  if (cierre) return <ResultadoCierre {...cierre} alTerminar={() => setCierre(null)} />
  if (caja === undefined) return null
  if (caja === null) return <AbrirCaja />
  return <CajaAbierta caja={caja} alCerrar={setCierre} />
}

interface Cierre {
  caja: Caja
  resumen: ResumenCaja
  presencias: Presencia[]
}

type Pestania = 'ventas' | 'movimientos'

interface Props {
  caja: Caja
  alCerrar: (cierre: Cierre) => void
}

function CajaAbierta({ caja, alCerrar }: Props) {
  const ventas = useLiveQuery(() => db.ventas.where('caja_id').equals(caja.id).reverse().sortBy('creado_en'), [caja.id])
  const movimientos = useLiveQuery(() => db.movimientosCaja.where('caja_id').equals(caja.id).reverse().sortBy('creado_en'), [caja.id])
  const [pestania, setPestania] = useState<Pestania>('ventas')
  const [modal, setModal] = useState<TipoMovimientoCaja | 'quien-cierra' | 'cierre' | null>(null)
  // Si se tocó "Cerrar caja" sin nadie elegido, el arqueo espera acá a que se elija quién cierra.
  const [arqueoPendiente, setArqueoPendiente] = useState<{ contado: number; nota: string | null } | null>(null)
  const ahora = useAhora()
  const atiende = useAtiende(caja.id)
  const empleados = useEmpleados()

  if (!ventas || !movimientos || !atiende || !empleados) return null
  const resumen = calcularResumen(caja, ventas, movimientos)
  const nombreDe = (id: string | null) => empleados.find((e) => e.id === id)?.nombre ?? null
  const vendido = [...vendidoPorEmpleado(ventas)].sort(([, a], [, b]) => b.total - a.total)
  const maximo = vendido[0]?.[1].total ?? 0
  const presentes = empleados.filter((e) => atiende.presentes.includes(e.id))
  const cierra = atiende.empleadoId ? { id: atiende.empleadoId, nombre: nombreDe(atiende.empleadoId) ?? '—' } : null

  const cerrar = async (montoContado: number, nota: string | null, cerradaPor = atiende.empleadoId) => {
    if (cerradaPor === null && presentes.length > 0) {
      setArqueoPendiente({ contado: montoContado, nota })
      return setModal('quien-cierra')
    }
    const cerrada = await cerrarCaja(caja, montoContado, nota, cerradaPor)
    const presencias = await db.presencias.where('caja_id').equals(caja.id).sortBy('entrada')
    alCerrar({ caja: cerrada, resumen, presencias })
  }

  const panelCierre = (conTitulo: boolean) => (
    <PanelCierre
      conTitulo={conTitulo}
      esperado={resumen.efectivo_esperado}
      cierra={cierra}
      alCambiarQuienCierra={presentes.length > 1 || (!cierra && presentes.length > 0) ? () => setModal('quien-cierra') : null}
      alConfirmar={(contado, nota) => void cerrar(contado, nota)}
    />
  )

  return (
    <div className="flex min-h-full">
      <section className="flex min-w-0 flex-1 flex-col gap-5 px-4 py-5 md:px-7 md:py-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="min-w-0 grow basis-full md:basis-0">
            <h1 className="text-[26px] font-extrabold tracking-tight">Caja</h1>
            <p className="text-[13px] text-tenue">
              Turno abierto{caja.abierta_por && ` por ${nombreDe(caja.abierta_por) ?? '—'}`} el {formatearDia(caja.abierta_en)} a las {formatearHora(caja.abierta_en)} · lleva{' '}
              {formatearDuracion(minutosEntre(caja.abierta_en, ahora))}
            </p>
          </div>
          <button onClick={() => setModal('ingreso')} className="h-[42px] rounded-full border border-borde px-4 text-sm font-semibold hover:bg-tarjeta">
            + Ingreso
          </button>
          <button onClick={() => setModal('egreso')} className="h-[42px] rounded-full border border-borde px-4 text-sm font-semibold hover:bg-tarjeta">
            − Egreso
          </button>
          <button onClick={() => setModal('cierre')} className={`${botonPrimario} h-[42px] px-5 text-sm lg:hidden`}>
            Cerrar turno
          </button>
        </div>

        <EnElTurno cajaId={caja.id} />

        <DetalleResumen montoInicial={caja.monto_inicial} resumen={resumen} />

        {vendido.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-tenue">Vendió cada uno</p>
            {vendido.map(([id, { total, ventas: cantidad }]) => {
              const nombre = nombreDe(id) ?? '—'
              return (
                <div key={id} className="flex items-center gap-3">
                  <Avatar id={id} nombre={nombre} tamano={30} />
                  <span className="w-20 truncate text-sm font-semibold">{nombre}</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-tarjeta">
                    <span className={`block h-full rounded-full transition-[width] duration-500 ${colorDePersona(id)}`} style={{ width: `${maximo ? (total / maximo) * 100 : 0}%` }} />
                  </span>
                  <span className="w-24 text-right text-sm font-semibold">{formatearPesosCorto(total)}</span>
                  <span className="hidden w-16 text-right text-xs text-apagado sm:block">
                    {cantidad} {cantidad === 1 ? 'venta' : 'ventas'}
                  </span>
                </div>
              )
            })}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div role="group" aria-label="Qué mostrar" className="flex gap-1 self-start rounded-xl bg-tarjeta p-1">
            {(['ventas', 'movimientos'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPestania(p)}
                aria-pressed={pestania === p}
                className={`h-9 rounded-[9px] px-3.5 text-sm font-semibold transition ${pestania === p ? 'bg-elevado text-tinta' : 'text-tenue hover:text-tinta'}`}
              >
                {p === 'ventas' ? 'Ventas' : 'Ingresos y egresos'} <span className="font-normal text-tenue">{p === 'ventas' ? ventas.length : movimientos.length}</span>
              </button>
            ))}
          </div>
          {pestania === 'ventas' ? <ListaVentas ventas={ventas} nombreDe={nombreDe} /> : <ListaMovimientos movimientos={movimientos} />}
        </div>
      </section>

      <aside className="hidden w-[360px] shrink-0 bg-panel p-6 lg:block">
        <div className="sticky top-6">{panelCierre(true)}</div>
      </aside>

      {(modal === 'ingreso' || modal === 'egreso') && <ModalMovimiento cajaId={caja.id} tipo={modal} alCerrar={() => setModal(null)} />}
      {modal === 'cierre' && (
        <Modal titulo="Cerrar el turno" alCerrar={() => setModal(null)}>
          {panelCierre(false)}
        </Modal>
      )}
      {modal === 'quien-cierra' && (
        <ElegirQuienAtiende
          candidatos={presentes}
          actual={atiende.empleadoId}
          titulo="¿Quién cierra?"
          detalle="El arqueo queda a su nombre."
          alCerrar={() => {
            setModal(null)
            setArqueoPendiente(null)
          }}
          alElegir={(id) => {
            elegirQuienAtiende(caja.id, id)
            setModal(null)
            if (arqueoPendiente) void cerrar(arqueoPendiente.contado, arqueoPendiente.nota, id)
            setArqueoPendiente(null)
          }}
        />
      )}
    </div>
  )
}
