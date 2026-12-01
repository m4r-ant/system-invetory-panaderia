# Estado real de implementación — primera entrega
Versión 0.1 | 2026-12-01. Código fuente publicado en main. No desplegado ni validado de extremo a extremo.

## Incluido en código
- Next.js App Router, React/TypeScript, Lucide, CSS oscuro responsive.
- Login y sesión opaca persistida en PostgreSQL, roles/áreas fijas, rutas protegidas, limitación inicial de intentos por usuario, origen de escritura validado.
- Dueño: /admin, inventario, recepción, producción (metas), ventas, historial, alertas, reportes, catálogo, usuarios, conciliación. Producción: /panaderia, /pasteleria, /ayudante con inicio, consumo, registro e historial. Ventas: /ventas e historial.
- Catálogo: alta de SKU, cambio de precio con historial, consulta. Usuarios: creación, activar/desactivar, revocar sesiones al desactivar. No edición avanzada, recuperación de contraseña ni roles delegables.
- Recepción, agotamiento, venta por unidad, medio opcional, plan de producción, registro efectivo opcional, saldo, movimientos, alertas internas y conteo físico directo aprobado por dueño.
- Operaciones con transacción y bloqueo de filas, clave idempotente, precios históricos en céntimos, stock estricto vs elaborado incierto.
- Conteo con versión de saldo, ajuste auditable y resolución de discrepancia. Producción anterior a conteo necesita revisión: registro de hoy tras conteo exige confirmar que la producción fue posterior. No hay flujo completo de producción tardía.
- Datos ficticios: cinco cuentas demo, diez artículos, Docker PostgreSQL, SQL de base, seed local. No contiene catálogo real.
- Reporte de ventas de hoy, tendencia de siete días y producción registrada; no métricas financieras ni comparaciones avanzadas.

## Diferencias respecto al diseño objetivo
- API real usa expectedUnitPriceCents/totalCents, no strings decimales. Roles enum/áreas arreglo; no RBAC granular. Fechas calendario Lima y turno día/noche solo en planes/producción, horarios reales aún pendientes.
- Para elaborados, movimientos conservadoramente vuelven a marcar incertidumbre; un conteo registra saldo físico a ese corte. No crear entradas ficticias. Validar política con dueño.
- No hay flujo separado de envío/aprobación de conteo delegado; el dueño aprueba en el mismo registro. No hay edición/desactivación de catálogo, reversión de ventas, merma, transformación, lotes/fechas, solicitudes de reposición, WhatsApp, caja, pago integrado ni backups automatizados.
- Login tiene límite por cuenta, pendiente de endurecimiento (IP/proxy, recuperación, sesión, revisión de seguridad y protección contra bloqueo de cuenta). Auditoría básica; faltan políticas de inmutabilidad y auditoría exhaustiva.
- SQL inicial idempotente para desarrollo, no un sistema de migraciones productivas. No hay lockfile. Revisar dependencias y versiones antes del piloto.

## Verificación realizada
- Se ejecutaron 9 pruebas unitarias de lib/rules.mjs y tests/rules.test.mjs en Node 22.16.0: 9 aprobadas, 0 fallos. Se compararon hashes Git de ambos archivos contra main (7490ef7 y 59d7e97), idénticos.
- No fue posible instalar dependencias: consulta npm falló; no hay PostgreSQL/Docker disponibles en el entorno de verificación. Build, typecheck completo, ejecución de SQL y pruebas de integración pendientes.
- scripts/smoke.mjs añade prueba de integración reproducible para entorno demo local con servidor y BD activos. No ejecutada en esta sesión. Crea datos ficticios y debe usarse en BD descartable.
- Diagramas UML/Mermaid y experiencia visual no fueron renderizados ni comprobados en navegador; código debe probarse en móviles y desktop.
## Próximos pasos
1. Ejecutar instalación, typecheck, build, seed y smoke en base local. Corregir hallazgos. Generar lockfile.
2. Validar catálogo/precios, turnos, políticas de conteo y producción opcional con negocio. Incorporar lote/aptitud antes de sobrantes.
3. Implementar reversión, conteos delegados y producción tardía, merma/transformación con trazabilidad y restricciones.
4. Completar reportes/turnos, solicitudes/alertas externas opcionales, seguridad, backups y pruebas de concurrencia.
5. Piloto y despliegue seguro. No utilizar datos reales ni cuentas demo antes de validación.
