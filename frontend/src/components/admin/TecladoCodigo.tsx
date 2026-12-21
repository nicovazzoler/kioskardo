import { useEffect, useEffectEvent, useState } from 'react'
import { LARGO_CODIGO } from '../../lib/codigoAdmin'

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

interface Props {
  // Devuelve si el código era el correcto; si no, se borra y se muestra el error.
  alCompletar: (codigo: string) => Promise<boolean>
  mensajeError?: string
}

// Teclado en pantalla para la tablet; con teclado físico también se pueden tipear los números.
export function TecladoCodigo({ alCompletar, mensajeError = 'Código incorrecto' }: Props) {
  const [digitos, setDigitos] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [verificando, setVerificando] = useState(false)
  // Cambia en cada error para que la animación vuelva a arrancar aunque el mensaje sea el mismo.
  const [errores, setErrores] = useState(0)

  const verificar = async (codigo: string) => {
    setVerificando(true)
    try {
      if (!(await alCompletar(codigo))) {
        setError(mensajeError)
        setErrores((n) => n + 1)
        setDigitos('')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo verificar el código')
      setErrores((n) => n + 1)
      setDigitos('')
    } finally {
      setVerificando(false)
    }
  }

  const agregar = (digito: string) => {
    if (verificando || digitos.length >= LARGO_CODIGO) return
    const nuevo = digitos + digito
    setDigitos(nuevo)
    setError(null)
    if (nuevo.length === LARGO_CODIGO) void verificar(nuevo)
  }

  const borrar = () => setDigitos((actual) => actual.slice(0, -1))

  const alPresionar = useEffectEvent((evento: KeyboardEvent) => {
    if (/^\d$/.test(evento.key)) agregar(evento.key)
    else if (evento.key === 'Backspace') borrar()
  })

  useEffect(() => {
    const oyente = (evento: KeyboardEvent) => alPresionar(evento)
    window.addEventListener('keydown', oyente)
    return () => window.removeEventListener('keydown', oyente)
  }, [])

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        key={errores}
        role="status"
        aria-label={`Código: ${digitos.length} de ${LARGO_CODIGO} dígitos`}
        className={`flex h-5 items-center gap-3.5 ${errores ? 'animate-sacude' : ''}`}
      >
        {Array.from({ length: LARGO_CODIGO }, (_, indice) => (
          <span
            key={indice}
            className={`h-3.5 w-3.5 rounded-full transition ${indice < digitos.length ? 'scale-110 bg-acento' : error ? 'bg-error/60' : 'bg-elevado'}`}
          />
        ))}
      </div>
      <p className="h-5 text-sm font-semibold text-error">{error}</p>
      <div className="grid grid-cols-[repeat(3,84px)] gap-2">
        {TECLAS.map((tecla) => (
          <BotonTecla key={tecla} alTocar={() => agregar(tecla)}>
            {tecla}
          </BotonTecla>
        ))}
        <span />
        <BotonTecla alTocar={() => agregar('0')}>0</BotonTecla>
        <button type="button" onClick={borrar} className="h-14 rounded-xl text-sm font-semibold text-tenue hover:bg-elevado hover:text-tinta">
          Borrar
        </button>
      </div>
    </div>
  )
}

function BotonTecla({ alTocar, children }: { alTocar: () => void; children: string }) {
  return (
    <button type="button" onClick={alTocar} className="h-14 rounded-full font-mono text-2xl font-medium transition hover:bg-elevado active:scale-95">
      {children}
    </button>
  )
}
