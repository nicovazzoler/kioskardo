import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  titulo: string
  alCerrar: () => void
  children: ReactNode
  ancho?: boolean
}

// Celular: hoja que sube desde abajo y ocupa casi toda la pantalla.
// Tablet/PC: ventana centrada.
export function Modal({ titulo, alCerrar, children, ancho = false }: Props) {
  useEffect(() => {
    const alPresionar = (evento: KeyboardEvent) => evento.key === 'Escape' && alCerrar()
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [alCerrar])

  // En el body: dentro de un papel (girado y con sombra) el fixed quedaría atado al papel y con sus colores.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 md:items-center md:p-6" onClick={alCerrar}>
      <div
        role="dialog"
        aria-label={titulo}
        className={`flex max-h-[95%] w-full animate-sube flex-col rounded-t-[22px] bg-panel shadow-2xl shadow-black/60 md:rounded-[22px] ${ancho ? 'md:max-w-2xl' : 'md:max-w-lg'}`}
        // Evita que un click adentro llegue al fondo y cierre el modal.
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 px-7 pt-6 pb-3">
          <h2 className="font-display text-[34px] leading-tight">{titulo}</h2>
          <button
            type="button"
            onClick={alCerrar}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-elevado text-lg leading-none text-tenue hover:text-tinta"
            aria-label="Cerrar"
          >
            ×
          </button>
        </header>
        <div className="overflow-y-auto px-7 pt-2 pb-[max(1.75rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
