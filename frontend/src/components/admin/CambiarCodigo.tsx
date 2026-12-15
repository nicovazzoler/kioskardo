import { useState, type FormEvent } from 'react'
import { cambiarDesbloqueo, guardarCodigoAdmin, LARGO_CODIGO } from '../../lib/codigoAdmin'
import { CODIGO_DEMO } from '../../lib/demo'
import { claseInput } from '../../lib/estilos'
import type { Kiosko } from '../../lib/modelos'
import { Campo } from '../Campos'

const SOLO_DIGITOS = new RegExp(`^\\d{${LARGO_CODIGO}}$`)

export function CambiarCodigo({ kiosko }: { kiosko: Kiosko }) {
  const [codigo, setCodigo] = useState('')
  const [repetido, setRepetido] = useState('')
  const [estado, setEstado] = useState<'editando' | 'guardado' | 'quitado' | 'no-coinciden'>('editando')
  const [error, setError] = useState<string | null>(null)
  const tieneCodigo = kiosko.codigo_admin_hash !== null

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (codigo !== repetido) return setEstado('no-coinciden')
    try {
      // Antes de guardar: si no, al aparecer el código se pide en el acto y se pierde esta pantalla.
      cambiarDesbloqueo(true)
      await guardarCodigoAdmin(kiosko, codigo)
      setCodigo('')
      setRepetido('')
      setEstado('guardado')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el código')
    }
  }

  const quitar = async () => {
    if (!confirm('¿Quitar el código? Cualquiera va a poder entrar a Admin, anular ventas y cambiar precios.')) return
    await guardarCodigoAdmin(kiosko, null)
    setEstado('quitado')
  }

  const cambiar = (setter: (valor: string) => void) => (valor: string) => {
    setter(valor.replace(/\D/g, '').slice(0, LARGO_CODIGO))
    setEstado('editando')
    setError(null)
  }

  const encabezado = (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight">Código de admin</h2>
        <p className="text-sm text-tenue">Se pide para entrar a Admin, anular una venta o cambiar un precio. Funciona sin internet.</p>
      </div>
      <div className="flex items-center gap-2.5" aria-hidden="true">
        {Array.from({ length: LARGO_CODIGO }, (_, i) => (
          <span key={i} className={`h-3.5 w-3.5 rounded-full ${tieneCodigo ? 'bg-acento' : 'bg-elevado'}`} />
        ))}
        <span className={`ml-1 text-sm font-semibold ${tieneCodigo ? 'text-acento' : 'text-damasco'}`}>{tieneCodigo ? 'Puesto' : 'Sin código'}</span>
      </div>
    </div>
  )

  if (kiosko.demo) {
    return (
      <div className="flex flex-col gap-4">
        {encabezado}
        <p className="text-sm text-tenue">
          En la demo el código es <strong className="font-extrabold text-tinta">{CODIGO_DEMO}</strong> y no se puede cambiar.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {encabezado}
      {!tieneCodigo && <p className="rounded-xl bg-damasco/12 px-3 py-2.5 text-sm text-tinta-suave">Sin código, cualquiera puede entrar a Admin, anular ventas y cambiar precios.</p>}
      <form onSubmit={guardar} className="flex flex-col gap-3" noValidate>
        <div className="grid grid-cols-2 gap-2.5">
          <Campo etiqueta={tieneCodigo ? 'Código nuevo' : 'Código'}>
            <input type="password" inputMode="numeric" autoComplete="off" value={codigo} onChange={(e) => cambiar(setCodigo)(e.target.value)} className={`${claseInput()} tracking-[0.4em]`} />
          </Campo>
          <Campo etiqueta="Repetilo">
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={repetido}
              onChange={(e) => cambiar(setRepetido)(e.target.value)}
              className={`${claseInput(estado === 'no-coinciden')} tracking-[0.4em]`}
            />
          </Campo>
        </div>
        {(estado === 'no-coinciden' || error) && <p className="text-sm text-error">{error ?? 'Los dos códigos no coinciden'}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={!SOLO_DIGITOS.test(codigo) || !repetido} className="h-11 rounded-full bg-elevado px-5 text-sm font-bold hover:bg-borde disabled:opacity-40">
            {tieneCodigo ? 'Cambiar código' : 'Poner código'}
          </button>
          {tieneCodigo && (
            <button type="button" onClick={quitar} className="h-11 rounded-full px-4 text-sm font-semibold text-tenue hover:bg-elevado hover:text-tinta">
              Quitar
            </button>
          )}
          {estado === 'guardado' && <span className="animate-pop text-sm font-semibold text-ok">Guardado</span>}
          {estado === 'quitado' && <span className="animate-pop text-sm font-semibold text-ok">Código quitado</span>}
        </div>
        <p className="text-xs text-apagado">{LARGO_CODIGO} números. Es un freno para que nadie lo haga sin querer, no una clave segura.</p>
      </form>
    </div>
  )
}
