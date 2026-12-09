import { Outlet } from 'react-router'
import { Ingreso } from '../components/cuenta/Ingreso'
import { useNecesitaClave } from '../lib/sesion'

// Para las pantallas que van en otro dispositivo: sin menú, pero con el ingreso.
export function SinMenuLayout() {
  const necesitaClave = useNecesitaClave()

  return (
    <>
      <Outlet />
      {necesitaClave && <Ingreso />}
    </>
  )
}
