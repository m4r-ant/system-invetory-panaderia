# Modelo relacional y arquitectura de datos
Versión 0.1 | 2026-12-01. Diseño propuesto basado en docs/04-especificacion-consolidada-mvp.md y docs/05-casos-de-uso-y-permisos.md.
PostgreSQL, una tienda y stock compartido. Modelo lógico preliminar; aún no se ha aplicado una migración ni validado con datos reales.

## Decisiones
- Un SKU corresponde a una única unidad de control fija. Insumos: envases agotados (saco, caja, paquete). Pan: unidades. Otros formatos pendientes. No convertir envases a peso real. Presentaciones múltiples no son requisito confirmado.
- Una sola posición de stock por SKU para la tienda. Área/turno son dimensiones de auditoría, no depósitos independientes.
- Historial de movimientos inmutable y proyección de saldos actualizada en la misma transacción.
- Cantidades enteras para el MVP de artículos por unidad/presentación, importes NUMERIC(14,2), moneda PEN. No usar float en dinero. Peso futuro requiere rediseñar unidad y precisión.
- UUID para documentos y operaciones; timestamps UTC con fecha operativa local America/Lima y turno separado. Horarios configurables, no inventados.
- No persistir contraseñas en claro, secretos ni credenciales de clientes.

## ERD lógico
```mermaid
erDiagram
 ROLES ||--o{ USERS : asigna
 ROLES ||--o{ ROLE_PERMISSIONS : concede
 PERMISSIONS ||--o{ ROLE_PERMISSIONS : integra
 USERS ||--o{ USER_AREAS : pertenece
 AREAS ||--o{ USER_AREAS : agrupa
 PRODUCTS ||--o{ PRODUCT_AREAS : habilita
 AREAS ||--o{ PRODUCT_AREAS : usa
 PRODUCTS ||--o{ PRODUCT_PRICES : tiene
 PRODUCTS ||--o| STOCK_BALANCES : proyecta
 USERS ||--o{ INVENTORY_MOVEMENTS : registra
 SHIFTS o|--o{ INVENTORY_MOVEMENTS : contextualiza
 INVENTORY_MOVEMENTS ||--|{ MOVEMENT_LINES : contiene
 PRODUCTS ||--o{ MOVEMENT_LINES : afecta
 USERS ||--o{ SALES : registra
 SHIFTS o|--o{ SALES : contextualiza
 SALES ||--|{ SALE_LINES : contiene
 PRODUCTS ||--o{ SALE_LINES : vende
 INVENTORY_MOVEMENTS ||--o| SALES : contabiliza
 USERS ||--o{ PRODUCTION_PLANS : asigna
 PRODUCTION_PLANS ||--|{ PRODUCTION_PLAN_LINES : define
 PRODUCTS ||--o{ PRODUCTION_PLAN_LINES : objetivo
 PRODUCTION_PLAN_LINES o|--o{ PRODUCTION_RECORDS : referencia
 PRODUCTS ||--o{ PRODUCTION_RECORDS : obtiene
 INVENTORY_MOVEMENTS o|--o| PRODUCTION_RECORDS : contabiliza
 USERS ||--o{ STOCK_COUNTS : registra
 STOCK_COUNTS ||--|{ STOCK_COUNT_LINES : detalla
 PRODUCTS ||--o{ STOCK_COUNT_LINES : verifica
 PRODUCTS ||--o{ RECONCILIATION_CASES : requiere
 PRODUCTS ||--o{ ALERTS : genera
 PRODUCTS ||--o{ REPLENISHMENT_REQUESTS : solicita
 INVENTORY_MOVEMENTS ||--o| TRANSFORMATIONS : contabiliza
 TRANSFORMATIONS ||--|{ TRANSFORMATION_LINES : contiene
 PRODUCTS ||--o{ TRANSFORMATION_LINES : transforma
 USERS ||--o{ AUDIT_EVENTS : realiza
 USERS ||--o{ IDEMPOTENCY_KEYS : solicita
```

## Diccionario lógico
PK = clave primaria, FK = clave foránea, UQ = única, NN = no nulo. Las relaciones y restricciones transversales deben materializarse en migraciones/servicios y pruebas.

| Tabla | Campos principales | Restricciones / función |
|---|---|---|
| roles | id PK, code UQ, name | Dueño, panadero, pastelero, ayudante, vendedora. |
| permissions | id PK, code UQ | Permisos de CU01–CU18. |
| role_permissions | role_id FK, permission_id FK | PK compuesta. |
| users | id PK, role_id FK, username UQ, display_name, password_hash, active, created_at | Cuenta individual; desactivar, no eliminar historial. |
| user_permission_grants | user_id FK, permission_id FK, granted_by FK, granted_at | PK compuesta; delegaciones explícitas, auditadas. |
| areas | id PK, code UQ, name | Producción panadería, pastelería, ventas; catálogo configurable. |
| user_areas | user_id FK, area_id FK | PK compuesta. |
| shifts | id PK, code UQ, label, starts_at, ends_at, active | Horas reales por configurar; permite turno nocturno. |
| products | id PK, sku UQ, name, kind, control_unit, presentation_label, min_stock, sellable, active | kind INSUMO, ELABORADO, MERCADERIA; min >= 0, unidad fija tras historial. |
| product_areas | product_id FK, area_id FK | PK compuesta; no representa saldo separado. |
| product_prices | id PK, product_id FK, amount, effective_from, effective_to | amount >= 0; intervalo no solapado por producto; guardar historial. |
| inventory_movements | id PK, type, actor_id FK, area_id FK opcional, shift_id FK opcional, occurred_at, operational_date, recorded_at, reason, reversal_of_id FK opcional | Tipo INITIAL, RECEIPT, DEPLETION, SALE, PRODUCTION, WASTE, TRANSFORMATION, ADJUSTMENT, REVERSAL. No UPDATE/DELETE de publicados. Reversión única por documento. |
| movement_lines | id PK, movement_id FK, product_id FK, delta_qty | delta distinto de 0, signo según tipo; una línea neta por producto/movimiento. |
| stock_balances | product_id PK/FK, ledger_qty, confidence, version, updated_at | Proyección; ledger_qty puede ser negativo solo en elaborado con déficit documental explícito. confidence CONFIRMED/UNCERTAIN/UNINITIALIZED. No afirmar que saldo registrado equivale a físico exacto. |
| sales | id PK, seller_id FK, shift_id FK opcional, operational_date, occurred_at, movement_id FK UQ, total, payment_method opcional, status | CONFIRMED/REVERSED; efectivo/Yape/null; moneda PEN; importe no prueba cobro. |
| sale_lines | id PK, sale_id FK, product_id FK, quantity, unit_price, line_total | quantity > 0, precio histórico, total = qty × precio. |
| production_plans | id PK, shift_id FK, operational_date, created_by FK, revision, status, supersedes_id FK opcional | Solo revisión vigente visible; historial preservado. |
| production_plan_lines | id PK, plan_id FK, product_id FK, target_qty | UQ(plan, producto); objetivo >= 0. |
| production_records | id PK, plan_line_id FK opcional, product_id FK, actor_id FK, shift_id FK opcional, actual_qty, occurred_at, operational_date, movement_id FK UQ opcional | actual >= 0; explícito 0 sin movimiento; ausencia de registro = desconocido. |
| stock_counts | id PK, actor_id FK, occurred_at, status, approved_by FK opcional, adjustment_movement_id FK opcional UQ | Conteo es evidencia, no altera stock hasta aprobación. |
| stock_count_lines | id PK, count_id FK, product_id FK, ledger_at_count, counted_qty, balance_version_at_count | UQ(count, producto); contado >= 0; detectar movimientos concurrentes. |
| reconciliation_cases | id PK, product_id FK, opening_movement_id FK opcional, opened_at, reason, status, resolved_at opcional, resolution_movement_id FK opcional | Un caso abierto por producto como mínimo; registrar ventas causantes en historial; cerrar solo con evidencia suficiente. |
| reconciliation_events | id PK, case_id FK, actor_id FK, movement_id FK opcional, event_type, note, occurred_at | Historial de decisiones y resoluciones parciales. |
| transformations | id PK, actor_id FK, occurred_at, movement_id FK UQ, note | Evento de reutilización, transacción única. |
| transformation_lines | id PK, transformation_id FK, product_id FK, direction, quantity | IN/OUT y cantidad >0; cantidades reales; origen apto según política. |
| replenishment_requests | id PK, product_id FK, requester_id FK, requested_qty opcional, status, created_at, resolved_at | PENDIENTE/ATENDIDA/CANCELADA; no incrementa stock. |
| alerts | id PK, product_id FK, type, threshold, opened_at, resolved_at opcional | UQ parcial por producto/tipo abierto; reposición resuelve si supera mínimo. |
| audit_events | id PK, actor_id FK opcional, entity_type, entity_id, action, metadata_json, occurred_at | No guardar credenciales; append-only. |
| idempotency_keys | actor_id FK, key, request_hash, operation_type, result_id, created_at | PK(actor,key); misma clave y hash devuelve mismo resultado; hash distinto = conflicto. |

Las asociaciones de lotes, fechas de aptitud y trazabilidad de sobrantes requieren validación antes de liberar RF-14/RF-18/RF-23 a uso real. No se asume una política de conservación. Cash_sessions, pagos integrados, múltiples tiendas y recetas quedan fuera.

## Invariante del saldo y transacciones
ledger_qty(p) = SUM(movement_lines.delta_qty para p). El inventario inicial se registra como movimiento positivo, no como valor duplicado. Toda mutación se ejecuta dentro de una transacción PostgreSQL:
1. Reclamar idempotencia con clave única y hash normalizado. Si existe, comparar hash y recuperar resultado.
2. Bloquear filas de productos/saldos en orden de SKU/ID estable (incluye todos los artículos de una operación). Crear proyección inicial de forma segura durante alta.
3. Revalidar permiso, catálogo, precio, cantidad y estado de confianza.
4. Guardar documento, movimiento y líneas con referencias; aplicar actualización de saldo y versión; reevaluar alertas/discrepancias.
5. Confirmar todo o revertir todo. Publicar notificación externa solo tras commit mediante outbox futuro.
No se permiten ajustes directos de saldo desde API. La proyección puede reconstruirse desde movimientos. La API debe hacer cumplir signos, unidades, coherencia de producto/plan y de sumas del documento, no solo las FKs.

## Producción opcional: estrategia de conciliación propuesta
- Un plan de producción de 500 no crea existencias. Si se confirman 480, movimiento +480.
- Cuando una venta de producto elaborado tiene saldo insuficiente o incierto, confirmar únicamente una venta realmente realizada, registrar salida íntegra y marcar discrepancia. Para mercadería estricta, rechazar. No crear entradas ficticias ni recortar salida para ocultar déficit.
- Ejemplo: saldo documental 0, se venden 120 panes sin registro de producción: ledger -120, confidence UNCERTAIN, caso abierto. Mostrar "pendiente de conciliación", nunca -120 panes físicos.
- Si después se confirma producción de 480 anterior a esa venta y no existe un conteo que ya la haya absorbido, entrada +480; saldo documental 360. Cerrar caso solo si administrador verifica cobertura; una entrada positiva por sí sola no demuestra stock físico.
- Si se realiza conteo físico, congelar/capturar versión y fecha de corte; aprobación verifica versión, o exige reconciliar movimientos posteriores y nuevo conteo. Ajuste = contado - saldo documental a corte. Una producción atrasada anterior al conteo aprobado no se vuelve a contabilizar sin corrección autorizada: registrar dato histórico con referencia y revisar efecto para no duplicar.
- Para insumos, CONFIRMED significa saldo de envases reportados, no cantidad real de contenido. Para elaborados la falta de datos debe ser visible incluso si ledger >0; registrar cobertura por fecha/turno, y no considerar un plan como prueba de producción.
- Indicadores: sumar ventas confirmadas no revertidas por fecha operativa; producción real solo registros explícitos; mostrar cobertura de datos (turnos/artículos registrados), evitar ratios cuando falte denominador.

## Índices y restricciones a implementar
- SKU y usuario únicos; FK restrictivas; cantidad >0, delta !=0, importes >=0.
- Índices por movement_lines(product_id,movement_id), movements(operational_date,type), sales(operational_date,seller_id), production_records(product_id,operational_date), planes(turno,fecha); precios con un intervalo activo por SKU y sin solapamiento; alertas/casos abiertos únicos parciales.
- Unicidad de movimiento por venta/producción/transformación; reversión única. Bloqueos e idempotencia se prueban en concurrencia; constraints CHECK no sustituyen validaciones transversales.
- Auditoría y permisos por rol + delegación + área; restringir acceso directo de aplicación a operaciones de escritura.

## Casos de prueba de datos
1. Agotamiento de un saco compartido entre turnos: una salida, mismo saldo visible a todos.
2. Recepción duplicada por reintento: único movimiento.
3. Dos ventas concurrentes de última unidad de bodega: una aceptada.
4. Venta de elaborado sin producción: salida completa y discrepancia; luego producción tardía sin conteo: saldo conciliable.
5. Producción tardía anterior a conteo aprobado: no duplicar entrada.
6. Conteo con venta posterior a captura: detectar versión desactualizada.
7. Cambio de precio no modifica importes históricos; medio de pago nulo válido.
8. Transformación: entrada/salida atómicas; merma y conservación diferenciadas.
9. Cambio de turno no elimina stock ni ventas; turno nocturno retiene fecha operativa asignada.
10. Reversión no altera pago real; registro comercial y stock quedan coherentes.

Siguiente: validar modelo con catálogo real; migraciones SQL/Prisma y pruebas de integración; contratos REST y frontend. Este documento es un diseño, no un esquema desplegado.
