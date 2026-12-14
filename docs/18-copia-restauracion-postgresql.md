# Copia y restauración de PostgreSQL

Esta prueba usa el servicio `db` de Docker Compose y crea una base de restauración con nombre propio. Ejecuta los comandos en PowerShell desde la raíz del proyecto. Para el piloto, identifica primero la base de origen que contiene los datos de demostración.

## Guardar una copia

```powershell
$origen = Read-Host 'Nombre de la base de origen'
if ($origen -notmatch '^[a-z][a-z0-9_]{0,62}$') { throw 'Nombre de base inválido' }
$id = [guid]::NewGuid().ToString('N').Substring(0, 12)
$carpeta = Join-Path $env:LOCALAPPDATA 'UniversalPanaderia\Copias'
New-Item -ItemType Directory -Path $carpeta -Force -ErrorAction Stop | Out-Null
$copia = Join-Path $carpeta "universal-$id.dump"
$archivoContenedor = "/tmp/universal-$id.dump"

docker compose exec -T db pg_dump -U universal -d $origen -Fc --no-owner --no-privileges -f $archivoContenedor
if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la copia' }
docker compose cp "db:${archivoContenedor}" $copia
if ($LASTEXITCODE -ne 0) { throw 'No se pudo guardar la copia en Windows' }
Get-FileHash -LiteralPath $copia -Algorithm SHA256
```

El archivo contiene datos de la aplicación, incluidas credenciales hasheadas. Guárdalo con acceso restringido y fuera del repositorio. Antes de operar con datos reales, define la frecuencia de las copias, su retención y una ubicación independiente del equipo.

## Restaurar y comprobar

En la misma sesión de PowerShell, restaura la copia guardada en Windows a una base nueva. Si ya cerraste la terminal, vuelve a indicar la ruta de la copia antes de continuar.

```powershell
if (-not (Test-Path -LiteralPath $copia -PathType Leaf)) { throw 'Selecciona una copia existente' }
$idPrueba = [guid]::NewGuid().ToString('N').Substring(0, 12)
$destino = "universal_restore_$idPrueba"
$archivoPrueba = "/tmp/universal-restore-$idPrueba.dump"

docker compose cp $copia "db:${archivoPrueba}"
if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar el respaldo al contenedor' }
docker compose exec -T db pg_restore --list $archivoPrueba
if ($LASTEXITCODE -ne 0) { throw 'El archivo no se pudo leer como respaldo de PostgreSQL' }
docker compose exec -T db createdb -U universal -T template0 $destino
if ($LASTEXITCODE -ne 0) { throw 'No se creó una base nueva. Restauración cancelada' }
docker compose exec -T db pg_restore -U universal -d $destino --single-transaction --no-owner --no-privileges $archivoPrueba
if ($LASTEXITCODE -ne 0) { throw 'La restauración falló' }

$consulta = 'SELECT (SELECT count(*) FROM products) AS productos, (SELECT count(*) FROM stock_balances) AS saldos, (SELECT count(*) FROM sales) AS ventas, (SELECT count(*) FROM production_plans) AS pedidos, (SELECT count(*) FROM stock_counts) AS conteos;'
docker compose exec -T db psql -U universal -d $destino -v ON_ERROR_STOP=1 -c $consulta
if ($LASTEXITCODE -ne 0) { throw 'No se pudieron consultar los datos restaurados' }
```

Compara los resultados con las cifras de la copia y revisa algunos registros con sus detalles. Si la base de origen está recibiendo operaciones, el conteo actual puede ser distinto al que quedó respaldado. Mantén apuntando la aplicación de uso diario a su base original durante la prueba.

Las herramientas del contenedor corresponden a la versión principal del servidor. Si ejecutas herramientas instaladas en Windows, usa la misma versión principal para la copia y la restauración.

- [PostgreSQL 16 — pg_dump](https://www.postgresql.org/docs/16/app-pgdump.html)
- [PostgreSQL 16 — pg_restore](https://www.postgresql.org/docs/16/app-pgrestore.html)
