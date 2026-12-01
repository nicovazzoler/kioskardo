# Kioskardo

Punto de venta para kioscos. Funciona en celular, tablet y PC como PWA (web instalable) y sigue
vendiendo sin conexión: cuando vuelve internet, sincroniza solo.

> **Estado: en desarrollo.** Las fases 1 a 5 están terminadas y probadas. La impresión de tickets
> (fase 6) está hecha pero falta probarla con la impresora real.

## Qué hace

- **Venta:** escaneo con pistola lectora o con la cámara del celular, búsqueda en todo el catálogo
  sin importar tildes, y los productos agrupados por categoría para tocarlos. Productos por peso
  ("$500 de caramelos"), de precio libre (fiambre: se tipea el monto de la balanza) e ítems
  "Varios". Se cobra con un toque eligiendo el medio de pago; el "¿con cuánto paga?" para el vuelto
  es opcional. Hasta dos medios de pago en una venta.
- **Inventario:** alta rápida escaneando el código, stock calculado a partir de movimientos (compra,
  merma, ajuste) y margen de ganancia por producto.
- **Turnos y caja:** el turno es la caja: se abre con el efectivo del cajón y marcando quiénes
  trabajan. Durante el turno se suma al que entra tarde o se anota al que se va antes; ingresos y
  egresos de efectivo, anulación de ventas. Al cerrar se hace el arqueo (contado contra esperado),
  se ven las horas de cada uno y se puede abrir el turno siguiente con la plata contada.
- **Admin:** detrás de un código de 4 números, sin usuarios. Historial de turnos y horas por
  empleado (semana, mes, mes anterior), empleados, datos del negocio y el código. El mismo código
  se pide para anular una venta o cambiar el precio de un producto.
- **Ticket:** vista previa después de cada venta y desde la caja, impresión en comandera térmica
  Bluetooth de 58 u 80 mm a través de la app RawBT. Los datos del negocio se cargan en Admin.
- **Otros dispositivos, en vivo:** una pantalla para el cliente que muestra la venta mientras se
  arma, el total y el vuelto; y un celu que escanea con la cámara y suma los productos a la venta
  de la tablet. Se eligen en Ajustes o manteniendo apretado el ícono de la app instalada.
- **Offline:** todo se guarda primero en el dispositivo y se sube al servidor cuando hay conexión.

## Pendiente

- **Fase 6:** probar el ticket con la impresora que compre el kiosco (acentos, ancho, corte).
- Más adelante: panel para un dueño con varios kioscos.

## Estructura

```
frontend/   React + TypeScript + Vite + Tailwind (PWA)
backend/    FastAPI + SQLAlchemy + Alembic + PostgreSQL
```

## Requisitos

- Node 22+
- Python 3.11+
- PostgreSQL 16 o más nuevo (propio o con `docker compose up -d`; Railway usa la 17)

## Levantar en desarrollo

### 1. Base de datos

Con Docker:

```bash
docker compose up -d
```

O en un Postgres propio:

```sql
CREATE USER kioskardo PASSWORD 'kioskardo';
CREATE DATABASE kioskardo OWNER kioskardo;
CREATE DATABASE kioskardo_test OWNER kioskardo;  -- para los tests
```

Con Docker, la base de tests se crea con:

```bash
docker compose exec db createdb -U kioskardo kioskardo_test
```

### 2. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env             # ajustar DATABASE_URL si hace falta
alembic upgrade head             # crea las tablas
python -m app.semilla            # crea el kiosko inicial
python -m app.sembrador          # datos de muestra, opcional (ver más abajo)
uvicorn app.main:app --reload
```

API en http://localhost:8000, documentación en http://localhost:8000/docs.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

App en http://localhost:5173. Las llamadas a `/api` se redirigen al backend.

Para probar desde el celular: conectarlo a la misma red wifi y abrir la dirección
`Network:` que muestra `npm run dev` (por ejemplo `http://192.168.0.10:5173`).

La cámara solo funciona con https. Para probar el escaneo con cámara desde el celular:
`npm run dev:https` y aceptar la advertencia del certificado en el navegador.

La pantalla para el cliente está en `/pantalla` y el escáner para el celu en `/escaner`. Para
probarlos, abrir la venta (`/`) en otra pestaña o dispositivo: se conectan con ella en vivo.

### 4. Datos de muestra

Recién instalada la app queda vacía: $0 y ningún movimiento. Para verla con un kiosco andando
(capturas, demos, probar a mano) hay un sembrador:

```bash
cd backend
python -m app.sembrador            # sobre una base vacía
python -m app.sembrador --rehacer  # borra productos, ventas y cajas, y siembra de nuevo
```

Deja 25 productos con código de barras, precio, costo y stock, una semana de ventas con todos
los medios de pago, seis cajas cerradas con arqueo y la de hoy abierta, y cuatro empleados con
sus horas en cada turno. Los datos son inventados
y siempre los mismos: la semilla del azar está fija, así que dos corridas dan lo mismo.

Escribe en la base que diga `DATABASE_URL` y, si no apunta a `localhost`, se niega a correr.

## Deploy en Railway

Todo corre en una sola imagen: el backend sirve la API y también el frontend compilado, así que
hay una sola URL y no hace falta configurar CORS. Lo que hay en el repo para esto:

| Archivo | Qué hace |
|---|---|
| `Dockerfile` | Compila el frontend con Node y arma la imagen final con Python, el backend y el frontend compilado. Al arrancar corre las migraciones pendientes, crea el kiosko si no existe y levanta el servidor en el puerto que diga `PORT`. |
| `railway.json` | Le dice a Railway que construya con ese `Dockerfile`, que la app está lista cuando `/api/salud` responde y que la reinicie si se cae. |
| `backend/app/config.py` | Acepta la `DATABASE_URL` tal como la da Railway (`postgresql://`) y no arranca sin `CLAVE_ACCESO` si la base no es local. |

### Primera vez

1. En [railway.com](https://railway.com): **New Project → Database → PostgreSQL**.
2. En ese mismo proyecto: **Create → GitHub Repo → `kioskardo`**. Railway encuentra el
   `railway.json` y construye con el `Dockerfile`. Si este primer deploy falla porque todavía no
   tiene las variables, es normal.
3. En el servicio de la app, pestaña **Variables**:

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `CLAVE_ACCESO` | una clave larga, la que se escribe en cada dispositivo la primera vez |

   `DATABASE_URL` va como referencia y no copiada: usa la red interna de Railway y si cambia la
   contraseña de la base se actualiza sola. `PORT` lo pone Railway y `FRONTEND_DIST`, el
   `Dockerfile`. Al guardar las variables, Railway vuelve a deployar.
4. **Settings → Networking → Generate Domain.** Queda una URL `https://…up.railway.app`. Si
   pregunta el puerto, es el que aparece en los logs: `Uvicorn running on http://0.0.0.0:XXXX`.
5. **Settings → Source:** que la rama sea `main`. Desde ahí, cada merge a `main` se deploya solo.
6. Abrir la URL en la tablet, ingresar la clave y en **Admin** cargar los datos del negocio, los
   empleados y el código. Desde Chrome, **Instalar app** la deja como un ícono más.
7. Instalar los backups: [backup/LEEME.md](backup/LEEME.md). En el plan Hobby, Railway no hace
   copias de la base.

### En cada deploy

Railway construye la imagen nueva y la arranca al lado de la que está andando. La nueva corre las
migraciones y, recién cuando `/api/salud` responde, pasa a recibir el tráfico. Si algo falla, sigue
la anterior. Los dispositivos toman la versión nueva al recargar la app.

### A tener en cuenta

- **Una sola réplica.** La pantalla del cliente y el escáner del celu dependen de salas que viven
  en la memoria del servidor (ver [En vivo](#en-vivo)).
- **La clave del kiosco** firma las sesiones: cambiarla en Railway cierra la sesión en todos los
  dispositivos, que la vuelven a pedir.
- **El código de admin** necesita https para calcularse en el dispositivo; la URL de Railway ya
  lo tiene.
- **El sembrador** se niega a correr contra una base que no sea `localhost`: los datos de muestra
  nunca llegan a la base real.

En desarrollo la API no pide clave. Para probar la pantalla de ingreso, agregar
`CLAVE_ACCESO=una-clave` en `backend/.env`.

## Comandos útiles

| Qué | Dónde | Comando |
|---|---|---|
| Tests backend | `backend/` | `pytest` (usa la base `kioskardo_test`) |
| Datos de muestra | `backend/` | `python -m app.sembrador` (`--rehacer` para reemplazarlos) |
| Tests frontend | `frontend/` | `npm test` |
| Lint backend | `backend/` | `ruff check . && ruff format --check .` |
| Nueva migración | `backend/` | `alembic revision --autogenerate -m "descripción"` |
| Lint frontend | `frontend/` | `npm run lint` |
| Build frontend | `frontend/` | `npm run build` |

## Convenciones del modelo de datos

- **Montos en centavos** (enteros): `150050` = $1.500,50.
- **Ids UUID generados en el cliente**, para poder registrar ventas sin conexión.
- **Stock como movimientos** (`+24` compra, `-2` venta): el stock actual es la suma.
- **Todo lleva `kiosko_id`**, preparado para varios kioscos.

## En vivo

La caja, la pantalla del cliente y el escáner del celu se conectan por un WebSocket (`/api/vivo`).
El servidor arma una sala por kiosko y reparte los mensajes: la caja manda el estado de la venta
a la pantalla y al celu, y el celu le manda a la caja los códigos que escanea. El código está en
`backend/app/vivo.py` y `frontend/src/lib/vivo.ts`.

- Necesita internet en los dispositivos. Sin conexión la caja vende igual; la pantalla y el
  escáner avisan y se reconectan solos cuando vuelve.
- Las salas viven en la memoria del servidor: funciona con un solo proceso de uvicorn (como
  arranca el `Dockerfile`). Con varios haría falta repartir los mensajes entre procesos (Redis).
- El escáner usa el lector de códigos de Chrome en Android, igual que la cámara en la venta.

## Turnos y horas

- Un turno es una caja: un solo cajón para todos los que trabajan en él. No se anota quién hizo
  cada venta, solo quién estaba.
- Cada empleado tiene una presencia por turno, con entrada y salida. Las horas son la suma de
  esas presencias; al cerrar el turno, el que seguía adentro sale a la hora del cierre.
- Todo se muestra en hora de Argentina (UTC−3), aunque el dispositivo tenga otra zona.
- El código de admin se guarda como SHA-256 y viaja a cada dispositivo para poder pedirlo sin
  conexión. Es un freno para que nadie anule o cambie precios sin querer, no seguridad: con 4
  números alcanza con probar. Si se olvida, se quita desde la base:
  `UPDATE kioskos SET codigo_admin_hash = NULL;`

## Offline

El frontend guarda el catálogo en IndexedDB (`frontend/src/lib/db.ts`) y lee siempre de ahí.
Cada cambio se aplica primero local y se encola en `pendientes`; `frontend/src/lib/sincronizacion.ts`
los sube en orden cada 15 segundos o al volver la conexión. Los endpoints son idempotentes
(el id lo genera el cliente), así que reenviar un pendiente no duplica nada.
