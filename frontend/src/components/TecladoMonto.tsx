const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0']

// Para la tablet: escribe en el mismo texto que el campo, así se puede usar uno u otro.
export function TecladoMonto({ valor, alCambiar }: { valor: string; alCambiar: (valor: string) => void }) {
  const tocar = (tecla: string) => alCambiar(valor === '0' ? tecla.replace(/^0+/, '') || '0' : valor + tecla)

  return (
    <div className="grid grid-cols-3 gap-2">
      {TECLAS.map((tecla) => (
        <button
          key={tecla}
          type="button"
          onClick={() => tocar(tecla)}
          className="h-[54px] rounded-xl bg-tarjeta text-xl font-semibold transition hover:bg-elevado active:scale-95"
        >
          {tecla}
        </button>
      ))}
      <button
        type="button"
        onClick={() => alCambiar(valor.slice(0, -1))}
        aria-label="Borrar"
        className="h-[54px] rounded-xl bg-tarjeta text-xl text-tenue transition hover:bg-elevado hover:text-tinta active:scale-95"
      >
        ⌫
      </button>
    </div>
  )
}
