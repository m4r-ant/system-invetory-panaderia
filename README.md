# Universal Panadería
Sistema interno de inventario y operaciones para una panadería, pastelería y bodega de una sola tienda.

**Estado:** análisis y diseño integral + primera base de implementación web y API. No probado ni listo para operación comercial. Repositorio privado.

## Inicio local (desarrollo)
Requisitos: Node.js >=20.6, npm, Docker Compose. Clonar el repo y abrir terminal en raíz.
```bash
cp .env.example .env.local
# Editar DEMO_PASSWORD en .env.local: contraseña local de al menos 12 caracteres.
docker compose up -d db
npm install
npm run db:seed
npm run dev
```
En PowerShell, usar `Copy-Item .env.example .env.local` al configurar el proyecto por primera vez. Compose publica PostgreSQL en `127.0.0.1:5433`. Si ya tienes `.env.local`, verifica que `DATABASE_URL` use ese puerto. Espera a que PostgreSQL esté healthy antes de ejecutar el seed y abre http://localhost:3000. Usuarios demo: dueno, panadero, pastelero, ayudante, vendedora. Todos usan la contraseña local elegida. Seed no cambia contraseñas de cuentas existentes. Usa estas cuentas solo en una base local de demostración.

Si arrancas Next.js en otro puerto, configura `APP_ORIGIN` con la dirección exacta que abrirás en el navegador, por ejemplo `http://127.0.0.1:3100`. Después reinicia el servidor para que tome el cambio.
```bash
npm run typecheck
npm test
npm run build
```
Con el servidor de demostración activo y apuntando a una base descartable, ejecuta `npm run test:integration` para probar permisos y operaciones a través de la API. Esa prueba crea registros ficticios.

## Pruebas de navegador

Con PostgreSQL local activo, las dependencias instaladas y `DATABASE_URL` configurada en `.env.local`, ejecuta:

```powershell
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

La primera línea se usa al instalar el navegador de pruebas. La suite crea su propia base de demostración y arranca otra instancia de la aplicación en un puerto libre. Verifica venta con Yape, recepción de mercadería y conteo físico, incluidos los saldos y el motivo registrado. La cuenta de PostgreSQL necesita permiso para crear bases. En caso de fallo, la salida indica la carpeta de resultados.

[GitHub Actions](.github/workflows/checks.yml) ejecuta TypeScript, las pruebas unitarias y las de navegador al subir cambios. La ejecución usa un PostgreSQL descartable. Si falla el navegador, los resultados quedan en el artefacto `resultados-playwright` de esa ejecución.

## Migraciones de PostgreSQL

Con `DATABASE_URL` apuntando a la base que quieres actualizar, ejecuta `npm run db:migrate`. El comando lee `.env.local`. Si el entorno ya proporciona la variable, también puedes ejecutar `node scripts/migrate.mjs`.

- En una base nueva, el comando crea el esquema. También incorpora bases existentes creadas con `db/001_core.sql`, como las del seed anterior, sin cambiar sus filas.
- `npm run db:seed` aplica primero las migraciones y después crea datos de demostración. Para actualizar una base con registros reales, usa solo el comando de migración.
- Cada versión aplicada queda en `schema_migrations` con el nombre y la huella SHA-256. Para cambiar el esquema, añade el siguiente archivo numerado en `db/`, por ejemplo `002_nombre_del_cambio.sql`. Conserva los archivos ya aplicados. Los archivos se ejecutan dentro de una transacción administrada por el comando.
- Comprueba primero los cambios en una copia restaurada y toma un respaldo antes de aplicarlos a la base en uso. [Copia y restauración de PostgreSQL](docs/18-copia-restauracion-postgresql.md).

## Páginas
Dueño: /admin, /admin/inventario, /admin/recepcion, /admin/produccion, /admin/ventas, /admin/historial, /admin/alertas, /admin/reportes. Producción: /panaderia, /pasteleria, /ayudante y sus subrutas consumo/registro/historial. Ventas: /ventas e historial. Catálogo, usuarios y conciliación: alta de productos, precios, alta/estado de cuentas y conteo físico aprobado por dueño; funciones avanzadas pendientes. Cada rol tiene acceso a su espacio y API autorizada.

## Documentación
- [Documento integral de análisis y diseño](docs/07-documento-analisis-diseno.md)
- [Especificación RF-01 a RF-27](docs/04-especificacion-consolidada-mvp.md)
- [Casos de uso y permisos](docs/05-casos-de-uso-y-permisos.md)
- [Modelo relacional](docs/06-modelo-relacional-postgresql.md)
- [Arquitectura y decisiones](docs/08-arquitectura.md)
- [Flujos y diagramas](docs/09-diagramas-flujos.md)
- [Diseño de pantallas](docs/10-diseno-interfaces.md)
- [Contratos API objetivo](docs/11-contratos-api.md)
- [Plan de pruebas y roadmap](docs/12-pruebas-roadmap.md)
- [Estado real y diferencias de implementación](docs/13-estado-implementacion.md)
- [Copia y restauración de PostgreSQL](docs/18-copia-restauracion-postgresql.md)

Los documentos 01–03 conservan entrevistas históricas. El 04 y el 07 consolidan decisiones. Catálogo, horarios, precios y stock inicial reales aún no están disponibles. No añadir secretos ni datos personales al repositorio. 

## Rediseño visual
/admin/inventario: inventario real registrado. /admin/inventario-demo: prototipo con datos ficticios, variantes, reservas, ubicaciones y ajustes locales. No modifica la base de datos. [Especificación](docs/14-rediseno-inventario.md).

## Pruebas en laptop y celular por Wi-Fi
Conservar APP_ORIGIN=http://localhost:3000 y añadir APP_DEV_ORIGINS=http://192.168.1.32:3000 a .env.local (usar la IP de Network indicada por Next.js). Reiniciar npm run dev. Se admiten localhost y 127.0.0.1 en puerto 3000 en desarrollo y los orígenes explícitos de APP_DEV_ORIGINS, separados por comas. En producción solo APP_ORIGIN; ningún comodín ni confianza derivada de Host. next.config.mjs configura allowedDevOrigins para los recursos de desarrollo. Usar red privada de confianza y credenciales ficticias, sin abrir puertos al Internet; HTTP local no cifra tráfico. Si cambia la IP, actualizar .env.local y reiniciar. No ejecutar seed nuevamente por este cambio.

## Recuperar acceso de demostración
Si seed ya creó cuentas, cambiar DEMO_PASSWORD no modifica sus hashes. En una BD local de pruebas, configurar DEMO_PASSWORD (mínimo 12 caracteres) y ejecutar `npm run db:reset-demo-passwords`. Solo cambia las cinco cuentas con identidad demo exacta, revoca sus sesiones y limpia sus intentos de login. No elimina productos, inventario ni ventas. Prohibido en producción o con una BD remota. No usar para cuentas reales.

## Inventarios Bodega y Taller
Bodega: /admin/inventario/bodega. Taller: /admin/inventario/taller. Clasificación por tipo existente (insumo → Taller; elaborado/mercadería → Bodega). Azúcar para vender y para producir deben tener SKU distintos. No requiere migración ni seed. [Detalle](docs/15-inventarios-bodega-taller.md).

## Gestión simplificada V2
Inicio centrado en el dueño, inventario sencillo con entradas y conteos, lista de compras, ventas recientes, configuración y navegación móvil. Detalles en [documentación V2](docs/16-gestion-simplificada-v2.md). Sin cambios SQL. Compilación y pruebas de navegador deben verificarse antes de aprobar la entrega.
## Seguridad del despliegue

- Configura `APP_ORIGIN` con el origen HTTPS público. El proxy o alojamiento debe manejar el certificado, redirigir HTTP a HTTPS y mantener el puerto de Next.js fuera del acceso directo de Internet.
- Aplica `node scripts/migrate.mjs` con `DATABASE_URL` disponible en el entorno antes de activar esta versión. Si cargas las variables desde `.env.local`, usa `npm run db:migrate`. En producción, cada administrador requiere una clave propia en `OWNER_MFA_SECRETS`, un objeto JSON que relaciona el usuario con su clave TOTP. Usa el almacén de secretos del alojamiento. Los administradores volverán a iniciar sesión con el segundo factor.
- Para generar una clave, ejecuta en privado `node -e "const a='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; console.log(Array.from(require('node:crypto').randomBytes(32), n=>a[n&31]).join(''))"`. Añádela manualmente en la aplicación autenticadora como clave basada en tiempo, SHA-1, seis dígitos y 30 segundos. Verifica el acceso del administrador antes de abrir el sistema al personal. Guarda un método de recuperación administrativo seguro. Si se pierde el autenticador, sustituye la clave, revoca las sesiones de la cuenta y verifica el acceso con el nuevo dispositivo.
- Para el límite adicional de acceso, configura en el proxy o alojamiento un límite por IP sobre la ruta de inicio de sesión. El límite por cuenta sigue activo en la aplicación.
- [Respaldo cifrado y restauración de prueba](docs/18-copia-restauracion-postgresql.md).

## Anuncios por correo

Entra como administrador y abre **Configuración → Anuncios por correo**. Redacta un asunto y un mensaje ficticios. **Guardar en buzón de prueba** conserva el anuncio en PostgreSQL para revisarlo luego. El buzón muestra un remitente y destinatario fijos bajo `panaderia.test`. Aplica primero las migraciones (`npm run db:migrate` en local).

El simulador actual funciona sin variables de correo ni credenciales. Se ejecuta dentro de la app, sin transporte SMTP ni peticiones a un proveedor.

### Exportar un borrador a Gmail de prueba

1. Usa una cuenta de prueba `@gmail.com` o una cuenta `@utec.edu.pe` si UTEC permite autorizar la aplicación. En Google Cloud, habilita Gmail API, configura el consentimiento OAuth en modo de prueba y añade esa cuenta como usuario de prueba. Crea un cliente OAuth. Para la autorización inicial, puedes usar el [OAuth 2.0 Playground de Google](https://developers.google.com/oauthplayground) con tus propias credenciales y su URI de redirección autorizada. Concede `https://www.googleapis.com/auth/gmail.compose` y `https://www.googleapis.com/auth/userinfo.email`, con acceso sin conexión para obtener un token de actualización. El permiso `gmail.compose` es restringido. Usa este flujo solo con tu cuenta de prueba.
2. Configura `GMAIL_TEST_EMAIL` con la dirección exacta de esa cuenta. En `.env.local` asigna `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` y `GMAIL_REFRESH_TOKEN`. Para un servidor futuro usa su gestor de secretos. Mantén estos valores en el servidor, fuera de Git y sin el prefijo `NEXT_PUBLIC_`.
3. Aplica las migraciones, pon `GMAIL_DRAFTS_ENABLED=true` en `.env.local` y reinicia la app. Desde un anuncio guardado, confirma que contiene datos ficticios y elige **Crear borrador en Gmail de prueba**. El servidor comprueba la cuenta autorizada y crea un borrador cuyo remitente es `GMAIL_TEST_EMAIL`, sin destinatarios. El proyecto solo integra la creación de borradores. Si Gmail no confirma si se creó, revisa Borradores en esa cuenta antes de repetir la operación.

Para una cuenta `@gmail.com` o `@utec.edu.pe` ya existente no necesitas comprar un dominio para crear borradores. UTEC puede bloquear el consentimiento OAuth de aplicaciones externas. La configuración del consentimiento y la posible verificación OAuth de Google son independientes del dominio de correo. Google puede expirar el token de actualización a los siete días cuando la app externa está en modo de prueba. Con `GMAIL_DRAFTS_ENABLED=false` solo se usa el buzón local.
