# Universal Panadería
Sistema interno de inventario y operaciones para una panadería, pastelería y bodega de una sola tienda.

**Estado:** MVP de uso interno. La demo local usa un catálogo ficticio y una base desechable. La compilación, 28 pruebas unitarias y la prueba de integración pasaron con PostgreSQL 16. El repositorio es privado.

## Inicio local (desarrollo)
Requisitos: Node.js >=20.6, npm, Docker Compose. Clonar el repo y abrir terminal en raíz.
```bash
cp .env.example .env.local
# Editar DEMO_PASSWORD en .env.local: contraseña local de al menos 12 caracteres.
docker compose --env-file .env.local up -d db
npm ci
npm run db:seed
npm run dev
```
En PowerShell, usar Copy-Item .env.example .env.local. Esperar a que PostgreSQL esté healthy antes de seed. Abrir http://localhost:3000. Usuarios demo: dueno, panadero, pastelero, ayudante, vendedora; todos usan la contraseña local elegida. Seed no cambia contraseñas de cuentas existentes. No publicar ni desplegar estas cuentas. Reiniciar datos solo en base descartable.
```bash
npm run typecheck
npm test
npm run build
```
Con el servidor de desarrollo activo, ejecuta `npm run test:integration`. La prueba verifica permisos, recepción, idempotencia, ventas simultáneas, precios y conciliación. Crea datos ficticios en una base local desechable.

## Recorrido para mostrar el proyecto

Usa únicamente la base local con el catálogo ficticio del seed.

1. Ingresa como **dueno** y revisa cómo el inventario separa Bodega y Taller.
2. Ingresa como **vendedora** y registra una venta ficticia de agua mineral. Comprueba la operación en el historial de ventas.
3. Vuelve a entrar como **dueno**, recarga el inventario y comprueba que la cantidad descontada se conserva.
4. Ejecuta la prueba de integración para comprobar permisos, movimientos y ventas simultáneas en una base descartable.

Si PostgreSQL ya ocupa el puerto 5432, configura `DB_HOST_PORT=5433` y cambia a `:5433` en `DATABASE_URL` dentro de `.env.local`. Usa el mismo comando de Compose que aparece arriba.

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

Los documentos 01–03 conservan entrevistas históricas. El 04 y el 07 consolidan decisiones. Catálogo, horarios, precios y stock inicial reales aún no están disponibles. No añadir secretos ni datos personales al repositorio. 

## Rediseño visual
/admin/inventario: inventario real registrado. /admin/inventario-demo: prototipo con datos ficticios, variantes, reservas, ubicaciones y ajustes locales. No modifica la base de datos. [Especificación](docs/14-rediseno-inventario.md).

## Pruebas en laptop y celular por Wi-Fi
Conservar APP_ORIGIN=http://localhost:3000 y añadir APP_DEV_ORIGINS=http://192.168.1.32:3000 a .env.local (usar la IP de Network indicada por Next.js). Reiniciar npm run dev. Se admiten localhost y 127.0.0.1 en puerto 3000 en desarrollo y los orígenes explícitos de APP_DEV_ORIGINS, separados por comas. En producción solo APP_ORIGIN; ningún comodín ni confianza derivada de Host. next.config.mjs configura allowedDevOrigins para los recursos de desarrollo. Usar red privada de confianza y credenciales ficticias, sin abrir puertos al Internet; HTTP local no cifra tráfico. Si cambia la IP, actualizar .env.local y reiniciar. No ejecutar seed nuevamente por este cambio.

## Recuperar acceso de demostración
Si seed ya creó cuentas, cambiar DEMO_PASSWORD no modifica sus hashes. En una BD local de pruebas, configurar DEMO_PASSWORD (mínimo 12 caracteres) y ejecutar `npm run db:reset-demo-passwords`. Solo cambia las cinco cuentas con identidad demo exacta, revoca sus sesiones y limpia sus intentos de login. No elimina productos, inventario ni ventas. Prohibido en producción o con una BD remota. No usar para cuentas reales.

## Inventarios Bodega y Taller
Bodega: /admin/inventario/bodega. Taller: /admin/inventario/taller. Clasificación por tipo existente (insumo → Taller; elaborado/mercadería → Bodega). Azúcar para vender y para producir deben tener SKU distintos. No requiere migración ni seed. [Detalle](docs/15-inventarios-bodega-taller.md).
