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
import { accionChica, claseChip } from '../lib/estilos'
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
        <h1 className="font-display text-[72px] leading-none">Admin</h1>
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
    <section className="flex flex-col gap-6 px-4 py-5 md:flex-row md:gap-10 md:px-8 md:py-7">
      <div className="flex shrink-0 flex-col md:w-[240px]">
        <h1 className="font-display text-6xl leading-none md:mb-5 md:text-[72px]">Admin</h1>
        <nav aria-label="Secciones de admin" className="-mx-4 flex gap-x-5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-col md:px-0">
          {SECCIONES.map(({ clave, nombre }, indice) => (
            <button
              key={clave}
              onClick={() => setSeccion(clave)}
              aria-current={seccion === clave}
              className={`${claseChip(seccion === clave)} gap-3 md:text-[26px]`}
            >
              <span className="hidden font-mono text-xs not-italic text-tenue md:inline">{String(indice + 1).padStart(2, '0')}</span>
              {nombre}
            </button>
          ))}
        </nav>
        <button onClick={salir} className={`${accionChica} self-start md:mt-4`}>
          <IconoCandado tamano={16} />
          Salir de admin
        </button>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-5 md:pt-[92px]">
        {!kiosko.codigo_admin_hash && seccion !== 'acceso' && (
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
            <span className="text-damasco">Admin está abierto: cualquiera puede entrar, anular ventas y cambiar precios.</span>
            <button onClick={() => setSeccion('acceso')} className={accionChica}>
              Poner un código →
            </button>
          </div>
        )}

        <div key={seccion} className="animate-sube">
          {seccion === 'empleados' && <ListaEmpleados />}
          {seccion === 'turnos' && <TurnosYHoras />}
          {seccion === 'negocio' && <DatosNegocio kiosko={kiosko} />}
          {seccion === 'acceso' && <Acceso kiosko={kiosko} conCuentas={conCuentas} />}
        </div>
      </div>
    </section>
  )
}
