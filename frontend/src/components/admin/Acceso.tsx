import type { Kiosko } from '../../lib/modelos'
import { CambiarCodigo } from './CambiarCodigo'
import { ListaDispositivos } from './ListaDispositivos'
import { ListaEncargados } from './ListaEncargados'

// Encargados y dispositivos solo existen al entrar con Google: con la clave o en la demo queda el código solo.
export function Acceso({ kiosko, conCuentas }: { kiosko: Kiosko; conCuentas: boolean }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="flex flex-col gap-8">
        <div>
          <h1 className="font-display text-[34px] leading-tight">Acceso</h1>
          <p className="text-sm text-tenue">{conCuentas ? 'Quién administra el local y desde qué dispositivos se usa' : 'El código que protege Admin, las anulaciones y los precios'}</p>
        </div>
        {conCuentas && <ListaEncargados local={kiosko.nombre} />}
        {conCuentas && <ListaDispositivos local={kiosko.nombre} />}
        {!conCuentas && <CambiarCodigo kiosko={kiosko} />}
      </div>
      {conCuentas && (
        <aside className="papel rotate-[0.6deg] px-6 pt-6 pb-7">
          <CambiarCodigo kiosko={kiosko} />
        </aside>
      )}
    </div>
  )
}
