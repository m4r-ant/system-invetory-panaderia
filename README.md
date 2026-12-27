# Universal Panadería
Sistema interno de inventario y operaciones para una panadería, pastelería y bodega de una sola tienda.

**Estado:** análisis y diseño integral + primera base de implementación web y API. No probado ni listo para operación comercial. Repositorio público: no subir contraseñas ni datos reales.

## Pendiente al pausar el proyecto (27 de diciembre de 2026)

El proyecto quedó en pausa por decisión del dueño. La app funciona en la PC, pero todavía no está lista para usarla con ventas reales.

### Para volver a abrir la app

1. Abre Docker Desktop y espera a que termine de cargar.
2. Ejecuta `docker compose up -d db` en la carpeta del proyecto.
3. Ejecuta `npm run dev` y abre http://localhost:3000.

No ejecutes `npm run db:seed` sobre la base en uso, porque volvería a crear productos de demostración.

### Falta aplicar a la base

Next.js 15.5.31 ya está instalado. Los otros cambios están en el código y la app funciona aunque no se hayan aplicado. Se hacen con la app apagada y en este orden:

1. Copia de la base ([instrucciones](docs/18-copia-restauracion-postgresql.md)).
2. `npm run db:migrate`, que agrega los índices de `db/009_performance_indexes.sql`.
3. `npm run db:app-role`, que crea un usuario de PostgreSQL con permisos limitados para la app. Cambia `DATABASE_URL` en `.env.local` y guarda la conexión de administrador en `.env.admin.local`, que Next.js no carga y Git ignora. Después de este paso, las migraciones actualizan también los permisos.
4. Borrar del servidor la base `universal_e2e_*` y el usuario `universal_e2e_*_app` que dejó una prueba interrumpida.

### Falta probar

- Las pruebas de navegador con los últimos cambios (`npm run test:e2e`). Pasaron las pruebas unitarias, los tipos y las pruebas de la API.
- El cambio que mantiene la pantalla visible al guardar y al cambiar de sección.
- Todas las pantallas en tamaño celular, y la cámara en celulares reales. La cámara necesita HTTPS.

### Falta configurar o decidir

- Envío de códigos por correo: Gmail rechaza la contraseña de aplicación.
- Ingreso con Google: faltan `GOOGLE_LOGIN_CLIENT_ID` y `GOOGLE_LOGIN_CLIENT_SECRET` en `.env.local`.
- Horas de inicio y fin de los turnos.
- Registrar Budín y Pan molido como productos, con su precio, antes de la prueba del cliente.
- Prueba de los flujos con el cliente. Se sugirió un enlace temporal de Cloudflare.
- Alojamiento: se recomendó Railway, en espera hasta después de esa prueba.
- Subir los cambios locales a GitHub. Todavía no se ha subido nada de este trabajo.

### Antes de usarla con datos reales

- Copias de respaldo automáticas y cifradas en el Google Drive de la panadería.
- HTTPS, y segundo factor para el dueño.
- Registro de los ingresos y salidas de cada cuenta, limpieza de sesiones vencidas y avisos cuando algo falla.
- Aviso de privacidad para los trabajadores y registro de quién lo aceptó.
- Confirmar con un abogado la inscripción del banco de datos personales, y con el contador los comprobantes de pago.
- Libro de Reclamaciones del local, si aún no lo tiene.

## Inicio local (desarrollo)
Requisitos: Node.js >=22.9, npm, Docker Compose. Clonar el repo y abrir terminal en raíz.
```bash
cp .env.example .env.local
# Editar DEMO_PASSWORD en .env.local: cualquier contraseña local de al menos 5 caracteres.
docker compose up -d db
npm install
npm run db:seed
npm run dev
```
En PowerShell, usar `Copy-Item .env.example .env.local` al configurar el proyecto por primera vez. Compose publica PostgreSQL en `127.0.0.1:5433`. Si ya tienes `.env.local`, verifica que `DATABASE_URL` use ese puerto. Espera a que PostgreSQL esté healthy antes de ejecutar el seed y abre http://localhost:3000. Usuarios demo: dueno, panadero, pastelero, ayudante (Panadería), ayudante2 (Pastelería), vendedora. Todos usan la contraseña local elegida. Seed no cambia contraseñas de cuentas existentes. Usa estas cuentas solo en una base local de demostración.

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

Con `DATABASE_URL` apuntando a la base que quieres actualizar, ejecuta `npm run db:migrate`. El comando lee `.env.local`. Si existe `.env.admin.local`, usa la conexión `DATABASE_ADMIN_URL` de ese archivo, que debe apuntar a la misma base. Si el entorno ya proporciona la variable, también puedes ejecutar `node scripts/migrate.mjs`.

- En una base nueva, el comando crea el esquema. También incorpora bases existentes creadas con `db/001_core.sql`, como las del seed anterior, sin cambiar sus filas.
- `npm run db:seed` aplica primero las migraciones y después crea datos de demostración. Para actualizar una base con registros reales, usa solo el comando de migración.
- Cada versión aplicada queda en `schema_migrations` con el nombre y la huella SHA-256. Para cambiar el esquema, añade el siguiente archivo numerado en `db/`, por ejemplo `002_nombre_del_cambio.sql`. Conserva los archivos ya aplicados. Los archivos se ejecutan dentro de una transacción administrada por el comando.
- Comprueba primero los cambios en una copia restaurada y toma un respaldo antes de aplicarlos a la base en uso. [Copia y restauración de PostgreSQL](docs/18-copia-restauracion-postgresql.md).

## Páginas
Dueño: /admin, /admin/registrar, /admin/inventario, /admin/recepcion, /admin/produccion, /admin/ventas, /admin/historial, /admin/alertas, /admin/reportes. Producción: /panaderia, /pasteleria, /ayudante y sus subrutas consumo/registro/historial. Ventas: /ventas e historial. Catálogo, usuarios y conciliación: alta de productos, precios, alta/estado de cuentas y conteo físico aprobado por dueño; funciones avanzadas pendientes. Cada rol tiene acceso a su espacio y API autorizada.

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

## Caja por turnos
Hay una sola caja. La vendedora que cobra pulsa **Abrir caja**, elige el turno e indica el dinero inicial. Es la líder hasta que la cierra, y solo ella cobra, anula ventas de su turno y cierra. Las demás vendedoras entran con su propia cuenta, arman el pedido y lo envían a la caja; la venta queda a nombre de la líder y guarda quién atendió. No hay horarios fijos.

- El pago en efectivo o Yape es obligatorio. La app no verifica pagos.
- El pan y los pasteles se pueden vender sin stock registrado, y el dueño ve el aviso en Inicio. La mercadería comprada sin stock se bloquea.
- Al cerrar, la líder cuenta el efectivo y los sobrantes (lo que se queda, lo que va para budín o pan molido y la merma). El conteo reemplaza el saldo de esos productos. El dueño ve la diferencia en **Ventas → Turnos de caja** y puede cerrar una caja olvidada indicando el motivo.
- En **Caja → Eventos de caja** la líder anota pagos a proveedores, compras, retiros, ingresos de sencillo y otros. Ajustan el efectivo esperado y el dueño los ve en el turno. **Otro** exige un detalle y puede no mover dinero.
- En la venta, las burbujas filtran por categoría. El dueño crea, renombra y asigna categorías en **Configuración → Productos y precios**.

Requiere las migraciones `005_cash_sessions.sql` y `008_cash_events_categories.sql` (`npm run db:migrate`).

## Producción y entregas
- **Cantidad preparada:** cada pedido queda como **Falta anotar** hasta que el trabajador escribe cuánto salió bien. Lo quemado o malogrado se anota aparte, con motivo. Se puede anotar lo de hoy y lo de ayer, para que el turno noche termine después de medianoche. No hay horarios fijos.
- **Entrega:** lo que se vende entra al stock cuando una vendedora confirma cuánto recibió. Si no coincide, el dueño lo ve en Inicio y en Producción. Lo que no se vende entra directo.
- **Pedido sugerido:** en **Producción**, la app promedia lo vendido el mismo día de la semana (hasta 4 semanas) o, si hay menos de dos, los últimos 14 días con ventas. Muestra en qué se basa. No descuenta el pan que quedó, solo lo informa. Los trabajadores ven el pedido cuando el dueño lo aprueba.
- **Queda poco:** el trabajador avisa desde **Insumos** y el producto pasa a la lista de compras. El aviso se quita al registrar la llegada o a mano.
- **Sobrantes:** lo separado al cerrar la caja sale del stock. Panadería o Pastelería anota qué producto salió, o que se botó. El budín y el pan molido deben estar registrados como productos elaborados.
- **Ayudantes:** cada uno apoya a una sola área, que el dueño elige en **Trabajadores**.

Requiere la migración `006_worker_flows.sql` (`npm run db:migrate`).

## Correos de las cuentas

El dueño registra un correo por cuenta en **Configuración → Correos de las cuentas**. La persona recibe un código de 6 números y lo escribe en **Mi cuenta**. Con el correo confirmado puede usar **Olvidé mi contraseña** en la pantalla de ingreso. El correo es opcional: una cuenta sin correo sigue funcionando igual, y si el dueño cambia un correo hay que confirmarlo de nuevo.

El código vence en 15 minutos, admite 5 intentos y se puede pedir una vez por minuto, hasta 5 por hora. Cambiar la contraseña cierra todas las sesiones de esa cuenta.

Requiere la migración `007_account_emails.sql` (`npm run db:migrate`).

**Modo de prueba.** En desarrollo, con `MAIL_ENABLED=false`, no sale ningún correo: los códigos quedan en el **Buzón de prueba** de esa misma pantalla y en la consola del servidor. En producción sin activar el envío no se manda nada.

**Envío real con Gmail:**

1. En la cuenta de Gmail de la panadería activa la verificación en dos pasos y crea una contraseña de aplicación.
2. En `.env.local` pon `MAIL_ENABLED=true`, `MAIL_USER` con la dirección y `MAIL_APP_PASSWORD` con esa contraseña de aplicación. No uses la contraseña normal ni la compartas por chat.
3. Reinicia la app. Para otro proveedor define también `MAIL_HOST` y `MAIL_PORT`.

## Ingreso con usuario, correo o Google

Cada persona puede escribir su usuario o el correo que el dueño registró, con su contraseña. **Ingresar con Google** funciona solo cuando ese correo ya está confirmado en **Mi cuenta** y es de Gmail o de Google Workspace. Google nunca crea cuentas, y no reemplaza el código de verificación del dueño cuando está configurado.

Para activarlo:

1. En [Google Auth Platform](https://console.cloud.google.com/auth/clients) crea un cliente OAuth de tipo **Aplicación web**.
2. En **URI de redireccionamiento autorizados** pon exactamente `http://localhost:3000/api/v1/auth/google/callback`. En producción agrega la misma ruta con tu dominio HTTPS; debe coincidir con `APP_ORIGIN`.
3. Si la app de Google está en modo de prueba, agrega como usuarios de prueba los correos que van a entrar.
4. En `.env.local` pon `GOOGLE_LOGIN_CLIENT_ID` y `GOOGLE_LOGIN_CLIENT_SECRET`, y reinicia la app. No compartas el secreto por chat.

Google no acepta direcciones de red local como `http://192.168.1.32:3000`: desde un celular hace falta un dominio con HTTPS. En desarrollo, sin credenciales, el botón explica que falta conectarlo; en producción no aparece.

## Escáner para ventas
En **Nueva venta**, **Escanear producto** abre la cámara y lee códigos QR y de barras (EAN, UPC, Code 128 y Code 39) con [html5-qrcode](https://github.com/mebjas/html5-qrcode). Cada lectura agrega una unidad. Para contar otra unidad del mismo producto, retira el código de la cámara y vuelve a mostrarlo.

Solo se venden productos registrados, y solo las cuentas de vendedor registran ventas. El dueño usa **Registrar productos** (`/admin/registrar`): con la cámara para productos con código de barras o QR, o a mano para panes y otros sin código, que el vendedor elige de la lista. Al escanear un código nuevo también puede asignarlo a un producto que ya está en el inventario; reemplaza su código anterior sin cambiar precio ni existencias. El navegador solo permite la cámara en HTTPS o en `http://localhost:3000` en la misma computadora. Un celular por Wi-Fi con HTTP no puede escanear.

## Recuperar acceso de demostración
Si seed ya creó cuentas, cambiar DEMO_PASSWORD no modifica sus hashes. En una BD local de pruebas, configurar DEMO_PASSWORD (mínimo 5 caracteres) y ejecutar `npm run db:reset-demo-passwords`. Solo cambia las cuentas con identidad demo exacta, revoca sus sesiones y limpia sus intentos de login. No elimina productos, inventario ni ventas. Prohibido en producción o con una BD remota. No usar para cuentas reales.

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
