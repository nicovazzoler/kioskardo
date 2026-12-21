## Comentarios en el código

Regla: el código se explica solo. Un comentario existe solo si dice algo que el código no dice.

Permitido:
- Una línea arriba de una función que no es obvia, diciendo qué hace.
- El porqué de algo que parece un error o una decisión rara.
- Un caso borde que no se ve leyendo.

Prohibido:
- Historia: "antes pasaba X", "se arregló porque", "ahora usamos Y en vez de Z". Eso va en el commit.
- Repetir lo que dice el nombre de la función o la línea de abajo.
- Comentarios de más de 3 líneas. Si hace falta más, la función hace dos cosas: partila.
- Comentar cada paso de una función.

### Historia

Mal:
```python
# Antes la venta se insertaba después de los movimientos y fallaba la foreign key,
# por eso ahora hacemos flush acá.
# Hacemos flush de la sesión
sesion.flush()
```

Bien:
```python
# MovimientoStock no tiene relationship con Venta, así que SQLAlchemy no sabe que la venta
# tiene que insertarse primero: el flush la manda a la base antes que los movimientos.
sesion.flush()
```

### Repetir el nombre o la línea de abajo

Mal:
```ts
// Descarta los cambios rechazados y vuelve a traer el catálogo del servidor.
export async function descartarRechazados() {
```

Bien (solo lo que el nombre no dice):
```ts
// Vuelve a traer el catálogo para deshacer lo que se había aplicado localmente.
export async function descartarRechazados() {
```

Mal (explica qué hace `useMemo`, no este código):
```ts
// useMemo: recalcula la lista filtrada solo si cambian los productos, la búsqueda o el filtro.
const visibles = useMemo(() => { ... }, [productos, busqueda, filtro])
```

Bien: sin comentario.

### Más de 3 líneas

Mal:
```python
"""Totales de una caja. Las ventas anuladas no cuentan.

El frontend hace la misma cuenta con sus datos locales (frontend/src/lib/resumenCaja.ts)
para mostrarla sin conexión: si cambia una, hay que cambiar la otra.
"""
```

Bien:
```python
"""Las ventas anuladas no cuentan. frontend/src/lib/resumenCaja.ts hace la misma cuenta
para funcionar sin conexión: si cambia una, hay que cambiar la otra.
"""
```

## Identidad visual: "Ticket de noche"

Un mostrador oscuro y, arriba, papeles: el ticket, el arqueo, el formulario abierto. El lienzo de referencia tiene todas las pantallas. Los colores, utilidades y animaciones están en `frontend/src/index.css`: usar las clases, nunca un hex suelto.

Superficies y texto:
- Mostrador `bg-fondo`; `bg-tarjeta` y `bg-elevado` solo para un hover o un control. No hay recuadros: se separa con espacio, con renglones de puntos (`puntos`) o con un papel.
- Texto `text-tinta`; secundario `text-tenue`; lo menos importante `text-apagado`.
- Lo que se está armando o editando va en `papel` (zigzag abajo incluido). Adentro del papel las mismas clases (`text-tinta`, `text-acento`, `text-ok`…) ya cambian a tinta oscura.

Color:
- `acento` (rojo) es lo activo o elegido: la opción con `onda`, la sección del menú, lo que está en la venta.
- `ok` (verde) es lo que salió bien: vuelto, "En línea", guardado. Nunca para elegir.
- `sello` es el botón de la acción principal: un solo sello por pantalla (Cobrar, Cerrar la caja). Si se apoya sobre un papel, el papel deja 56 px abajo (`pb-14`).
- Categorías (`lib/categorias.ts`) y personas (`lib/personas.ts`) mantienen su color.

Formas:
- Opciones como palabras, no pastillas: `claseChip`, `claseSegmento`, `claseOpcion` (la elegida va con `onda`).
- Acciones secundarias en texto (`accionChica`), pegadas a lo que modifican; nunca flotando solas.
- Inputs con línea abajo (`claseInput`).

Letra:
- Instrument Sans para el texto; Instrument Serif (`font-display`) para títulos, totales y opciones.
- JetBrains Mono (`font-mono`) para precios en listas, códigos, horas, tickets y rótulos (`rotulo`).
- Un monto nunca se corta con "…": si puede ser largo, `letraQueEntra` le achica la letra.

Movimiento:
- `animate-sube` para lo que aparece, `animate-entra` para una línea nueva, `animate-pop` para un resultado (vuelto, tilde), `animate-pulso` cuando cambia un total y `animate-sella` cuando cae un sello.
- Con "reducir movimiento" del sistema no se anima nada: ya está en `index.css`.
- `Modal` se monta en `document.body`: adentro de un papel rotado, un `fixed` quedaría atrapado y heredaría la tinta del papel.
