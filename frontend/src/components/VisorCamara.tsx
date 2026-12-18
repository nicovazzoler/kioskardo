import type { RefObject } from 'react'

interface Props {
  video: RefObject<HTMLVideoElement | null>
  error: string | null
  // Clase de texto: pinta las esquinas y la línea.
  trazo?: string
}

export function VisorCamara({ video, error, trazo = 'text-acento' }: Props) {
  if (error) return <p className="rounded-[22px] bg-error/12 px-4 py-6 text-error">{error}</p>
  return (
    <div className="relative overflow-hidden rounded-[22px] bg-lateral">
      <video ref={video} className="aspect-[4/3] w-full object-cover" muted playsInline />
      <MarcoEscaneo trazo={trazo} />
    </div>
  )
}

// Esquinas del recuadro y la línea que barre: indica dónde poner el código.
export function MarcoEscaneo({ trazo }: { trazo: string }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${trazo}`}>
      <svg
        viewBox="0 0 230 190"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        className="absolute top-[42%] left-1/2 h-[54%] max-h-[190px] -translate-x-1/2 -translate-y-1/2"
      >
        <path d="M3 40V3h40M187 3h40v37M227 150v37h-40M43 187H3v-37" />
      </svg>
      {/* Sin animación (reducir movimiento) queda quieta en el medio. */}
      <span className="absolute inset-x-[22%] top-1/2 h-0.5 animate-barrido bg-current shadow-[0_0_14px_currentColor]" />
    </span>
  )
}
