import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Acceso } from '../components/admin/Acceso'
import { DatosNegocio } from '../components/admin/DatosNegocio'
import { ListaEmpleados } from '../components/admin/ListaEmpleados'
import { TecladoCodigo } from '../components/admin/TecladoCodigo'
import { TurnosYHoras } from '../components/admin/TurnosYHoras'
import { cambiarDesbloqueo, codigoCorrecto, useAdminDesbloqueado } from '../lib/codigoAdmin'
import { CODIGO_DEMO } from '../lib/demo'
import { esTokenDeDispositivo } from '../lib/dispositivo'
import { IconoCandado } from '../components/Iconos'
import { claseChip } from '../lib/estilos'
import { useKiosko } from '../lib/kiosko'
import type { Kiosko } from '../lib/modelos'
import { leerToken } from '../lib/sesion'

const SECCIONES = [
  { clave: 'empleados', nombre: 'Empleados' },
  { clave: 'turnos', nombre: 'Turnos y horas' },
  { clave: 'negocio', nombre: 'Datos del negocio' },
  { clave: 'acceso', nombre: 'Acceso' },
] as const

type Seccion = (typeof SECCIONES)[number]['clave']

export function AdminPage() {
  const kiosko = useKiosko()
  const desbloqueado = useAdminDesbloqueado()

  // Al salir de Admin se vuelve a pedir el código.
  useEffect(() => () => cambiarDesbloqueo(false), [])

  if (kiosko === undefined) {
    return <p className="p-6 text-damasco">Los datos del negocio se cargan la primera vez que la app se conecta al servidor. Revisá la conexión.</p>
  }
  if (kiosko.codigo_admin_hash && !desbloqueado) return <PedirCodigo kiosko={kiosko} />
  return <PanelAdmin kiosko={kiosko} />
}

function PedirCodigo({ kiosko }: { kiosko: Kiosko }) {
  return (
    <section className="flex min-h-full flex-col items-center justify-center gap-7 p-6">
      <div className="animate-sube text-center">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-acento/12 text-acento">
          <IconoCandado tamano={24} />
        </span>
        <h1 className="text-[32px] font-extrabold tracking-tight">Admin</h1>
        <p className="mt-1 text-tenue">Ingresá el código del dueño</p>
      </div>
      <TecladoCodigo
        alCompletar={async (codigo) => {
          const correcto = await codigoCorrecto(kiosko, codigo)
          if (correcto) cambiarDesbloqueo(true)
          return correcto
        }}
      />
      <p className="max-w-sm text-center text-sm text-apagado">
        {kiosko.demo ? `En la demo, el código es ${CODIGO_DEMO}.` : 'El mismo código se pide para anular una venta o cambiar un precio.'}
      </p>
    </section>
  )
}

function PanelAdmin({ kiosko }: { kiosko: Kiosko }) {
  const [seccion, setSeccion] = useState<Seccion>('empleados')
  const navegar = useNavigate()
  // Con la clave o en la demo no hay cuentas de Google ni dispositivos vinculados.
  const conCuentas = esTokenDeDispositivo(leerToken())

  const salir = () => {
    cambiarDesbloqueo(false)
    navegar('/')
  }

  return (
    <section className="flex flex-col gap-5 px-4 py-5 md:px-7 md:py-6">
      <div className="flex items-center gap-3">
        <nav aria-label="Secciones de admin" className="-mx-4 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
          {SECCIONES.map(({ clave, nombre }) => (
            <button key={clave} onClick={() => setSeccion(clave)} aria-current={seccion === clave} className={claseChip(seccion === clave)}>
              {nombre}
            </button>
          ))}
        </nav>
        <button onClick={salir} className="hidden h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-tenue hover:bg-tarjeta hover:text-tinta md:flex">
          <IconoCandado tamano={16} />
          Salir de admin
        </button>
      </div>

      {!kiosko.codigo_admin_hash && seccion !== 'acceso' && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-damasco/12 px-4 py-3 text-sm text-tinta-suave">
          <span className="flex-1">Admin está abierto: cualquiera puede entrar, anular ventas y cambiar precios.</span>
          <button onClick={() => setSeccion('acceso')} className="h-9 rounded-full bg-damasco px-3.5 font-bold text-fondo">
            Poner un código
          </button>
        </div>
      )}

      <div key={seccion} className="animate-sube">
        {seccion === 'empleados' && <ListaEmpleados />}
        {seccion === 'turnos' && <TurnosYHoras />}
        {seccion === 'negocio' && <DatosNegocio kiosko={kiosko} />}
        {seccion === 'acceso' && <Acceso kiosko={kiosko} conCuentas={conCuentas} />}
      </div>
    </section>
  )
}
