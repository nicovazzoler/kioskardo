# Backups

La base tiene las ventas, las cajas y el stock de cada kiosco. Si se pierde, no hay forma de
rehacerla: por eso se copia todas las noches, se prueba que la copia sirve y se guarda fuera del VPS.

## En el VPS (la app oficial)

| Qué | Cada cuánto | Dónde queda |
|---|---|---|
| copia completa de la base, cifrada | todas las noches a las 04:30 (hora argentina) | Google Drive, carpeta `kioskardo-backups`, 90 días |
| la misma copia sin cifrar | ídem | el VPS, `/var/backups/kioskardo`, 7 días |

Lo hace `despliegue/servidor/backup.sh`. Antes de subir nada, **restaura la copia en una base
descartable y compara tabla por tabla** (filas y contenido) contra la oficial. Si no da igual, o
falla cualquier paso, llega un aviso por Telegram al mismo chat de los pedidos de alta.

La copia que va a Drive está **cifrada con una clave pública**: el VPS puede cerrar el candado
pero no abrirlo. Si alguien entra a tu Drive, ve archivos que no puede leer. La clave que los
abre la tenés solo vos.

### Instalarlo (una sola vez)

Todo en el VPS, salvo lo que dice "en la PC".

1. **Programas:**

   ```bash
   sudo apt install -y age rclone
   ```

2. **La clave.** `age-keygen` muestra tres renglones y no los guarda en ningún lado:

   ```bash
   age-keygen
   # created: 2026-12-22T...
   # public key: age1...
   AGE-SECRET-KEY-1...
   ```

   - Los tres renglones van a tu gestor de contraseñas (y mejor también impresos). **Sin la
     `AGE-SECRET-KEY` las copias de Drive no las abre nadie, ni vos.**
   - En `/srv/kioskardo/.env` va solo la pública. Para no copiarla a mano, se saca de la secreta:
     pegar el renglón `AGE-SECRET-KEY-1...`, Enter y Ctrl+D.

     ```bash
     PUB=$(age-keygen -y)
     sudo sed -i '/^BACKUP_CLAVE_PUBLICA=/d' /srv/kioskardo/.env
     echo "BACKUP_CLAVE_PUBLICA=$PUB" | sudo tee -a /srv/kioskardo/.env
     ```

     Si `age-keygen -y` da error, la secreta quedó mal copiada: generar un par nuevo.

3. **Drive.** El VPS no tiene navegador, así que el permiso de Google se da desde la PC.

   - En la PC: `winget install Rclone.Rclone` (y abrir una terminal nueva).
   - En el VPS: `sudo rclone config` y responder:

     | Pregunta | Respuesta |
     |---|---|
     | `n/s/q>` | `n` (remoto nuevo) |
     | `name>` | `drive` |
     | `Storage>` | `drive` |
     | `client_id>` y `client_secret>` | Enter (vacío) |
     | `scope>` | `drive.file` (solo ve lo que crea él: no puede leer el resto de tu Drive) |
     | `service_account_file>` | Enter |
     | `Edit advanced config?` | `n` |
     | `Use web browser to automatically authenticate?` | `n` |

     Muestra una línea `rclone authorize "drive" "..."`: copiarla, correrla **en la PC**, elegir la
     cuenta de Google en el navegador y pegar en el VPS lo que devuelve. Después `Configure this
     as a Shared Drive?` → `n`, `y` para guardar y `q` para salir.

   - Probarlo: `sudo rclone mkdir drive:kioskardo-backups && sudo rclone lsd drive:` tiene que
     mostrar la carpeta.

4. **El script y el horario.** Se copian del clon que usa el despliegue automático:

   ```bash
   R=/var/lib/kioskardo-actualizar/repo/despliegue/servidor
   sudo install -m 755 $R/backup.sh /usr/local/bin/backup-kioskardo
   sudo install -m 755 $R/restaurar.sh /usr/local/bin/restaurar-kioskardo
   sudo install -m 644 $R/kioskardo-backup.service $R/kioskardo-backup.timer /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now kioskardo-backup.timer
   ```

5. **Probarlo ahora** sin esperar a la noche:

   ```bash
   sudo systemctl start kioskardo-backup
   journalctl -u kioskardo-backup -n 20
   ```

   Tiene que terminar en `OK: kioskardo_...dump, ... restauración probada`, y en
   drive.google.com aparece el archivo `.dump.age` en `kioskardo-backups`.

Si se cambia `backup.sh`, el paso 4 se repite: el despliegue automático no toca `/usr/local/bin`.

### Cómo saber que sigue andando

- **Si falla, llega un Telegram** diciendo en qué paso. El detalle: `journalctl -u kioskardo-backup`.
- **Los lunes llega un Telegram aunque todo ande** ("backup OK"). Si un lunes no llega, el
  backup dejó de correr: el VPS estuvo apagado, se desactivó el timer o se perdió el permiso de Drive.
- `cat /var/backups/kioskardo/ULTIMO` muestra el último backup bueno, y
  `systemctl list-timers kioskardo-backup` cuándo es el próximo.
- Si un día falla con "la base cambió mientras se copiaba", es que se estuvo vendiendo justo a esa
  hora: reintenta solo durante unos minutos. Si pasa seguido, cambiar la hora en el `.timer`.

### Restaurar

`restaurar-kioskardo` primero guarda la base como está (`antes_de_restaurar_...dump`), así que si
el backup no era el que se quería, se vuelve con ese archivo. Pide escribir `RESTAURAR` para seguir.

**De los últimos 7 días** (está en el VPS):

```bash
ls /var/backups/kioskardo
sudo restaurar-kioskardo /var/backups/kioskardo/kioskardo_20261222_0430.dump
```

**Más viejo, o si se perdió el VPS** (está en Drive, cifrado):

```bash
sudo rclone copy drive:kioskardo-backups/kioskardo_20261222_0430.dump.age /root/
sudo nano /root/clave.txt          # pegar el renglón AGE-SECRET-KEY-1... y guardar
sudo age -d -i /root/clave.txt -o /root/kioskardo_20261222_0430.dump /root/kioskardo_20261222_0430.dump.age
sudo shred -u /root/clave.txt      # la clave no queda en el VPS
sudo restaurar-kioskardo /root/kioskardo_20261222_0430.dump
```

En un VPS nuevo, antes hay que levantar Kioskardo vacío (`docker compose up -d`) para que exista la base.

### Qué se probó

Con el `compose.yaml` real y una base con los datos de muestra (5 locales, 179 ventas):

- El backup completo: copia, restauración en una base descartable, cifrado, subida (a una carpeta
  local en lugar de Drive) y la copia local. La copia de "Drive" descifrada con la clave privada
  es idéntica a la local.
- Que avise por Telegram y no deje archivos ni contenedores sueltos cuando: falta la clave, Drive no
  responde, la base cambia sin parar mientras se copia, y la copia restaurada no da igual (se le
  cambió un total a una venta a propósito).
- Que si la base cambia un momento y después se queda quieta, reintenta y sale bien.
- Que borra las copias de más de 90 días en Drive y de más de 7 en el VPS, y nada más.
- El aviso de los lunes.
- `restaurar-kioskardo`: borrar todas las ventas y restaurar devuelve la base idéntica; un archivo
  que no es un backup se rechaza sin tocar nada; uno cortado a la mitad falla, avisa con qué archivo
  volver, y volver con ese archivo deja la base como estaba.

Lo que no se pudo probar acá: la subida a Google Drive de verdad. Se prueba con el paso 5.

## En Railway (GitHub Actions)

Es lo que se usaba antes del VPS, y sigue sirviendo para una instalación en Railway: ahí la base
tiene una URL pública y la puede copiar GitHub. En el VPS no, porque la base no tiene red.

La base tiene las ventas, las cajas y el stock del kiosco. En el plan Hobby, Railway no hace
backups (los de punto exacto en el tiempo son del plan Pro), así que la copia la tenemos que
hacer nosotros.

| Qué | Cada cuánto | Dónde queda |
|---|---|---|
| `pg_dump` en GitHub Actions | todas las noches, 00:00 hora argentina | artifact de un repo privado, 90 días |

Antes de dar un backup por bueno, el workflow lo **restaura en una base descartable y la compara
contra la original**: cantidad de filas de cada tabla, el total de las ventas, de los pagos, de los
movimientos de caja y del stock. Si algo no coincide, la corrida falla y GitHub manda un mail.

### Instalarlo (una sola vez, después del deploy)

1. **Crear un repositorio PRIVADO** en GitHub, por ejemplo `kioskardo_backups`.
   Tiene que ser privado: los artifacts de un repo público los puede bajar cualquiera.

2. **Copiar estos archivos** de `backup/github-actions/` a ese repo:

   ```
   .github/workflows/backup.yml   <- backup.yml
   scripts/hacer_backup.sh        <- hacer_backup.sh
   scripts/verificar_restore.sh   <- verificar_restore.sh
   .gitattributes                 <- .gitattributes
   ```

   El `.gitattributes` hace falta si se suben desde Windows: sin él, los `.sh` pueden quedar con
   finales de línea de Windows y fallan en GitHub con `$'\r': command not found`.

3. **Cargar la URL de la base** en ese repo: *Settings → Secrets and variables → Actions →
   New repository secret*.
   - Nombre: `DATABASE_URL`
   - Valor: en Railway, servicio Postgres → *Variables* → **`DATABASE_PUBLIC_URL`**.
     La que termina en `.railway.internal` no sirve: solo funciona adentro de Railway.

4. **Probarlo**: pestaña *Actions* → *Backup de la base* → *Run workflow*. Si sale verde, en la
   portada del repo aparece `ULTIMO_BACKUP.md` con la fecha.

### Cómo saber que sigue andando

- **`ULTIMO_BACKUP.md`** en la portada del repo tiene la fecha del último backup bueno. Si quedó
  vieja, el backup dejó de correr.
- **Si una corrida falla, GitHub manda un mail.** No dejarlo pasar: esa noche no hubo copia, o
  salió una que no restaura bien. Si falló porque una venta sin conexión se subió justo mientras
  corría, alcanza con volver a correrlo a mano.
- GitHub apaga los workflows programados de repos sin actividad durante 60 días. El commit diario
  de `ULTIMO_BACKUP.md` evita eso, pero si llega un mail avisando que lo va a desactivar, entrar y
  reactivarlo.

### Bajar un backup

Pestaña **Actions** → la corrida del día que se busca → abajo de todo, en **Artifacts**.

### Restaurar

Nunca encima de la base en uso como primer paso. Primero una base nueva al lado:

```bash
# 1. En Railway: Create -> Database -> PostgreSQL (queda una base vacía nueva)
# 2. Restaurar el dump ahí, con su DATABASE_PUBLIC_URL
pg_restore --dbname="URL_DE_LA_BASE_NUEVA" --no-owner --no-privileges kioskardo_20261118_0000.dump
```

Después apuntar la app a esa base (variable `DATABASE_URL` del servicio) y revisar en Caja que
la última caja cerrada dé lo mismo que antes.

### Qué se probó

Contra PostgreSQL 16 y 17, con los mismos scripts:

- `hacer_backup.sh` con una base con ventas y con una recién creada (solo el kiosko): las dos
  dan un dump de 11 tablas que se restaura.
- Los cuatro casos de falla salen con error y **no dejan archivo**: sin `DATABASE_URL`, base
  inexistente, dump corrupto (cortado a propósito) y menos tablas de las esperadas.
- `verificar_restore.sh` restaurando en un `postgres:16` de Docker, como hace el workflow: con
  una copia sana da todo igual, y si la base cambia después del dump lo detecta y falla.

Lo que no se pudo probar acá: el workflow corriendo en GitHub (instalar el `pg_dump` del servidor,
subir el artifact y el commit de `ULTIMO_BACKUP.md`). Se prueba con el paso 4 de la instalación.
