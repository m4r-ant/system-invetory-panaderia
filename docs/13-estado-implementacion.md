# Primera base de implementación — estado real
Commit de backend + frontend publicados. No se ha compilado, ejecutado ni desplegado en esta sesión.
## Incluido en código
- Next.js App Router, TypeScript, React, Lucide, CSS oscuro mobile-first.
- Login y sesión opaca persistida en PostgreSQL, roles/áreas fijas, rutas protegidas.
- Páginas: /admin (resumen), /admin/inventario, /admin/recepcion, /admin/produccion, /admin/ventas, /admin/historial, /admin/alertas, /admin/reportes; /panaderia, /pasteleria, /ayudante con inicio/consumo/registro/historial; /ventas con inicio/historial; login.
- Catálogo demo y precios leídos de BD. Catálogo, usuarios y conciliación tienen páginas claramente pendientes de edición. No se han implementado sus mutaciones.
- API inicial: GET me/products/production/plans/inventory/movements/reports/summary/operations/:key; POST auth/login/auth/logout/inventory/receipts/inventory/depletions/sales/production/plans/production/records.
- Transacciones de movimientos y ventas, bloqueo de filas, clave idempotente, precios históricos, stock estricto vs elaborado incierto, alertas internas, plan sin efecto en stock.
- Datos demo: cinco cuentas ficticias, diez productos; contraseña definida localmente. Docker PostgreSQL, SQL inicial, seed, 8 pruebas unitarias de reglas.
## Diferencias de la primera implementación respecto al diseño objetivo
- Dinero en céntimos enteros (exacto) y cantidad entera. API implementada usa expectedUnitPriceCents/totalCents, no strings decimales previstos; documentar o adaptar antes de publicar contratos externos.
- Roles por enum y áreas por arreglo, no RBAC granular todavía. Turnos de planes día/noche y fecha de Lima; los movimientos y ventas usan fecha calendario local, no horarios operativos definitivos. Planes mostrados del día actual. Producción atrasada bloqueada hasta conciliación.
- La confianza de todo elaborado se mantiene incierta; se abren casos al mover elaborados. Resolver casos requiere implementar conteo/ajuste. Se evita inventar stock. No hay saldo físico confirmado.
- La alerta interna de stock estricto se evalúa en movimientos, no hay notificación externa ni solicitudes.
- No hay precios reales, promociones, ventas por peso, caja, procesamiento de pagos, lotes, transformación/merma, reversión, backups ni auditoría completa operativa.
- No se han verificado dependencias, build, typecheck, ejecución SQL o pruebas contra una BD real. El login necesita limitación de intentos y endurecimiento antes de producción. Instalar dependencias y fijar lockfile, auditar versiones y validar HTTPS/configuración.
## Próximo incremento
1. Ejecutar npm install, npm run typecheck, npm test, npm run build, docker compose y seed en base descartable.
2. Implementar catálogo/precios y administración de usuarios con revocación de sesiones; migraciones versionadas y permisos delegables.
3. Conteos, conciliación y reversión con corte/versionado; pruebas reales de concurrencia y operaciones repetidas.
4. Validar política alimentaria y lotes; sobrantes/mermas/transformaciones.
5. Reportes por turnos reales, filtros, exportación, WhatsApp opcional.
6. Piloto y despliegue seguro, sin cuentas demo.

## Incremento de administración y conciliación
Se añade creación de SKU, actualización de precios, creación/activación/desactivación de cuentas, revocación de sesiones al desactivar, auditoría básica de administración, conteo físico directo aprobado por dueño con versión de saldo y movimiento de ajuste atómico. Las páginas /admin/catalogo, /admin/usuarios y /admin/conciliacion dejan de ser marcadores. GET users y stock-counts; POST products, products/:id/prices, users, users/:id/status y stock-counts. El conteo es simplificado: no hay conteo delegado con revisión posterior ni flujo completo de registros tardíos. Al conciliar, un elaborado se marca registrado a ese corte; movimientos posteriores de elaborados vuelven a marcar incertidumbre conservadoramente. Activar una cuenta no restablece contraseña. No hay edición/desactivación de catálogo ni RBAC configurable. Las operaciones de cuentas no almacenan contraseña en idempotencia ni sessionStorage. Actualizar SQL local ejecutando db:seed nuevamente en base de desarrollo; no sustituye migraciones productivas.
Corrección: se admite una entrada parcial de producción que reduce déficit documental sin exigir que desaparezca de inmediato. Se añade prueba de este caso. La lectura de precios ocurre después de bloquear productos/saldos.
