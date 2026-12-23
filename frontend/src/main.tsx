import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import './index.css'
import { AppLayout } from './layouts/AppLayout'
import { SinMenuLayout } from './layouts/SinMenuLayout'
import { AdminPage } from './pages/AdminPage'
import { AjustesPage } from './pages/AjustesPage'
import { iniciarReporteDeErrores, reportarError } from './lib/errores'
import { iniciarSincronizacion } from './lib/sincronizacion'
import { CajaPage } from './pages/CajaPage'
import { CargarStockPage } from './pages/CargarStockPage'
import { EscanerPage } from './pages/EscanerPage'
import { InventarioPage } from './pages/InventarioPage'
import { PrivacidadPage, TerminosPage } from './pages/LegalPage'
import { PantallaClientePage } from './pages/PantallaClientePage'
import { PromosPage } from './pages/PromosPage'
import { SistemaPage } from './pages/SistemaPage'
import { VentaPage } from './pages/VentaPage'

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <VentaPage /> },
      { path: '/inventario', element: <InventarioPage /> },
      { path: '/inventario/cargar', element: <CargarStockPage /> },
      { path: '/promos', element: <PromosPage /> },
      { path: '/caja', element: <CajaPage /> },
      { path: '/ajustes', element: <AjustesPage /> },
      { path: '/admin', element: <AdminPage /> },
    ],
  },
  // Van en otro dispositivo, a pantalla completa: sin menú.
  {
    element: <SinMenuLayout />,
    children: [
      { path: '/pantalla', element: <PantallaClientePage /> },
      { path: '/escaner', element: <EscanerPage /> },
    ],
  },
  { path: '/sistema', element: <SistemaPage /> },
  { path: '/privacidad', element: <PrivacidadPage /> },
  { path: '/terminos', element: <TerminosPage /> },
])

iniciarReporteDeErrores()
iniciarSincronizacion()

// Con estas funciones React ya no muestra el error en la consola: lo hacen ellas.
function alFallarReact(error: unknown) {
  console.error(error)
  reportarError(error)
}

createRoot(document.getElementById('root')!, { onCaughtError: alFallarReact, onUncaughtError: alFallarReact }).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
