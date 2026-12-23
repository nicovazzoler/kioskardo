import { Link, useSearchParams } from 'react-router'
import { ListaProveedor } from '../components/cargar/ListaProveedor'
import { Remito } from '../components/cargar/Remito'
import { accionChica, claseChip } from '../lib/estilos'

export function CargarStockPage() {
  const [parametros, setParametros] = useSearchParams()
  const conLista = parametros.get('con') === 'lista'

  return (
    <div className="h-full overflow-y-auto">
      <section className={`mx-auto flex flex-col gap-5 px-4 py-5 md:px-8 md:py-7 ${conLista ? 'max-w-4xl' : 'max-w-6xl'}`}>
        <div>
          <Link to="/inventario" className={accionChica}>
            ← Stock
          </Link>
          <h1 className="font-display text-5xl leading-none md:text-[64px]">Cargar stock</h1>
        </div>
        <nav className="flex flex-wrap gap-x-7">
          <button type="button" onClick={() => setParametros({}, { replace: true })} aria-pressed={!conLista} className={claseChip(!conLista)}>
            Lo que llegó
          </button>
          <button type="button" onClick={() => setParametros({ con: 'lista' }, { replace: true })} aria-pressed={conLista} className={claseChip(conLista)}>
            Lista de precios con IA
          </button>
        </nav>
        {conLista ? <ListaProveedor /> : <Remito />}
      </section>
    </div>
  )
}
