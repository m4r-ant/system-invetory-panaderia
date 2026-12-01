# Casos de uso y permisos — Universal Panadería
Versión 0.1 | 2026-12-01 | Diseño propuesto a partir de docs/04-especificacion-consolidada-mvp.md. No es implementación.

## Actores
- Usuario autenticado (actor abstracto).
- Dueño / administrador: gestiona usuarios, catálogo, precios, recepción, planes, conciliaciones, estadísticas y alertas.
- Personal de producción: panadero, pastelero y ayudante, con permisos y áreas asignados individualmente.
- Vendedora: registra ventas de productos, consulta catálogo y disponibilidad.
- Servicio de mensajería: actor externo futuro; WhatsApp no es requisito de salida del MVP.

## Diagrama general UML (PlantUML)
```plantuml
@startuml
left to right direction
actor "Usuario" as U
actor "Dueño" as A
actor "Producción" as P
actor "Vendedora" as V
U <|-- A
U <|-- P
U <|-- V
rectangle "Universal Panadería — MVP" {
 usecase "CU01 Iniciar sesión" as C1
 usecase "CU02 Administrar usuarios" as C2
 usecase "CU03 Gestionar catálogo y precios" as C3
 usecase "CU04 Registrar recepción" as C4
 usecase "CU05 Registrar agotamiento" as C5
 usecase "CU06 Registrar venta" as C6
 usecase "CU07 Consultar existencias" as C7
 usecase "CU08 Gestionar plan de producción" as C8
 usecase "CU09 Consultar plan" as C9
 usecase "CU10 Registrar producción efectiva" as C10
 usecase "CU11 Registrar conteo físico" as C11
 usecase "CU12 Conciliar y corregir" as C12
 usecase "CU13 Registrar merma" as C13
 usecase "CU14 Transformar sobrantes" as C14
 usecase "CU15 Consultar alertas y reposición" as C15
 usecase "CU16 Consultar reportes e historial" as C16
 usecase "CU17 Validar y registrar movimiento" as M
 usecase "CU18 Registrar medio de pago" as C18
 usecase "Calcular total" as T
}
U -- C1
U -- C7
A -- C2
A -- C3
A -- C4
A -- C8
A -- C12
A -- C16
A -- C15
A -- C11
A -- C13
A -- C14
A -- C6
A -- C5
A -- C9
A -- C10
P -- C5
P -- C9
P -- C10
P -- C15
P -- C11
P -- C13
P -- C14
V -- C6
V -- C15
C4 ..> M : <<include>>
C5 ..> M : <<include>>
C6 ..> M : <<include>>
C6 ..> T : <<include>>
C10 ..> M : <<include>>
C12 ..> M : <<include>>
C13 ..> M : <<include>>
C14 ..> M : <<include>>
C18 ..> C6 : <<extend>>\n[medio indicado]
@enduml
```
CU11 solo está disponible a personal autorizado; registrar conteo no cambia stock por sí mismo. CU09 y CU10 son independientes: confirmar producción no es extensión obligatoria de consultar plan. Login es precondición, no include en cada operación.

## Matriz de permisos propuesta
✓ = permitido; D = permiso delegado explícitamente; — = denegado por defecto. Área restringe catálogo operativo/planes, nunca crea un inventario independiente.
| Permiso | Dueño | Panadero | Pastelero | Ayudante | Vendedora |
|---|---|---|---|---|---|
| user.manage / catalog.manage / price.manage | ✓ | — | — | — | — |
| inventory.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| receipt.post | ✓ | — | — | — | — |
| depletion.post | ✓ | ✓ | ✓ | ✓ | — |
| sale.post | ✓ | — | — | — | ✓ |
| plan.manage | ✓ | — | — | — | — |
| plan.read / production.post | ✓ | ✓ | ✓ | ✓ | — |
| count.submit | ✓ | D | D | D | D |
| adjustment.approve / reversal.post | ✓ | — | — | — | — |
| waste.post / transformation.post | ✓ | D | D | D | — |
| replenishment.request | ✓ | ✓ | ✓ | ✓ | ✓ |
| alerts.read.all / reports.read.all / audit.read | ✓ | — | — | — | — |
| own.history.read | ✓ | ✓ | ✓ | ✓ | ✓ |
No autoservicio de alta; una cuenta por persona. La autorización se evalúa en el servidor para cada solicitud.

## Especificaciones
Precondición común salvo CU01: sesión válida, usuario activo y permiso apropiado. Para mutaciones de stock: artículos activos, unidad de control válida, cantidad positiva, identidad de operación estable; auditoría y transacción atómica. En errores no debe quedar un efecto parcial.

### CU01 — Iniciar sesión (RF-01)
Actor: usuario. Pre: cuenta activa creada por administrador. Flujo: ingresar credenciales > verificar hash y estado > crear sesión > cargar navegación autorizada. Alternos: credenciales inválidas, cuenta desactivada, intentos excesivos; mensajes genéricos y limitación de intentos. Post: sesión segura o ningún acceso.

### CU02 — Administrar usuarios (RF-01)
Actor: dueño. Flujo: crear cuenta > asignar rol, áreas y permisos > activar; editar o desactivar con historial. Alternos: identificador repetido, permiso inválido; impedir perder el último administrador activo. Post: acceso actualizado; revocar sesiones al desactivar.

### CU03 — Gestionar catálogo y precios (RF-02, RF-16)
Actor: dueño. Flujo: crear SKU, tipo, categoría, unidad, presentación, áreas y mínimo; configurar precio para vendible > confirmar. Cambios de precio generan historial; venta conserva precio aplicado. Alternos: SKU duplicado, precio no válido, cambio de unidad con historial (bloquear; nuevo SKU o migración explícita). Post: catálogo consultable.

### CU04 — Registrar recepción (RF-03, RF-04)
Actor: dueño. Flujo: elegir artículos > indicar cantidades recibidas > revisar > confirmar > generar movimiento positivo y saldo > reevaluar alerta. Alternos: cantidad inválida, reintento, error de red; recuperar resultado original por idempotencia. Inventario inicial es tipo de movimiento distinto, autorizado por artículo una sola vez. Post: existencia incrementada por cantidad real.

### CU05 — Registrar agotamiento (RF-05)
Actor: producción o dueño. Flujo: buscar insumo > indicar número de presentaciones completamente terminadas > confirmar > descontar stock compartido > revisar alertas. Alternos: saldo insuficiente o registro previo del mismo evento: rechazar/revisar; reintento mismo identificador: resultado original. Post: historial registra al informante y turno, no atribuye todo el consumo a esa persona. Abrir un saco no genera salida.

### CU06 — Registrar venta (RF-06, RF-13, RF-25)
Actor: vendedora o dueño. Flujo: seleccionar productos y unidades > obtener precios vigentes > calcular total > confirmar venta realmente realizada > servidor revalida precios, autorización y stock > almacena venta, líneas con precio histórico y salidas > devuelve número de venta. CU18 opcional antes de confirmar. Alternos: precio cambiado (mostrar nuevo total y pedir reconfirmación), saldo estricto insuficiente (rechazar), elaborado con producción pendiente (permitir solo bajo política de conciliación documentada; marcar incertidumbre), red fallida (consultar identidad de operación), cancelar carrito (sin movimiento). Post: venta y salida inseparables. No procesa pago.

### CU07 — Consultar existencias (RF-07)
Actor: usuario. Flujo: buscar/filtrar > consultar cantidad registrada, unidad, mínimo, última actualización y confianza. Alternos: producto elaborado no conciliado: mostrar pendiente, no prometer disponibilidad física. Post: consulta sin cambios.

### CU08 — Gestionar plan de producción (RF-22)
Actor: dueño. Flujo: seleccionar fecha operativa y turno > agregar metas por producto > publicar plan > modificar mediante revisión auditable o cancelar si corresponde. Alternos: línea repetida, turno no válido, plan cancelado; conservar revisiones. Post: plan visible; ningún movimiento de stock.

### CU09 — Consultar plan (RF-22)
Actor: producción/dueño. Flujo: consultar turno/fecha > ver metas y última revisión. Alterno: sin plan disponible, mostrar estado vacío. Post: no altera inventario ni obliga a registrar producción.

### CU10 — Registrar producción efectiva (RF-17)
Actor: producción/dueño. Uso opcional. Flujo: elegir artículo y turno/tanda > vincular plan si existe > indicar cantidad buena obtenida > confirmar > entrada de producto terminado > reevaluar discrepancias. Alternos: cantidad cero registrada explícitamente (evento sin entrada); sin registro (desconocido); error o reintento; producción tardía anterior a conteo (enviar a revisión, no duplicar stock). Post: resultado real, no objetivo, y sin descuento automático de insumos.

### CU11 — Registrar conteo físico (RF-03, RF-11, RF-18)
Actor: dueño o delegado. Flujo: fijar corte consistente y seleccionar artículo > contar físicamente > identificar cantidad apta y otros destinos según autorización > enviar revisión. Alternos: movimiento concurrente desde corte (recontar o reconciliar con corte documentado); cantidad no verificable (mantener pendiente). Post: evidencia de conteo, no salida automática.

### CU12 — Conciliar y corregir (RF-11, RF-12, RF-19)
Actor: dueño. Flujo: abrir discrepancia/conteo o registro incorrecto > revisar movimientos y fecha efectiva > elegir corrección justificada > confirmar contramovimiento o ajuste con referencia > recalcular saldo y confianza. Alternos: corrección duplicada, conteo vencido, corrección de venta histórica (reversión comercial y de stock coherentes, no devolución de dinero automática). Post: trazabilidad íntegra. No borrar eventos; no convertir discrepancia en venta.

### CU13 — Registrar merma (RF-15, RF-27)
Actor: dueño o delegado. Flujo: seleccionar artículo y cantidad no apta/perdida > motivo > confirmar salida. Alternos: saldo insuficiente o aptitud no determinada (revisión). Post: merma auditable independiente de consumo/venta.

### CU14 — Transformar sobrantes (RF-18, RF-23, RF-27)
Actor: dueño o delegado. Flujo: identificar sobrantes aptos y su origen > indicar cantidades reales utilizadas > registrar artículo derivado y cantidad real obtenida > confirmar entradas y salidas en transacción. Alternos: falta de stock conocido, lote no apto o trazabilidad insuficiente (bloquear/revisar); reintento. Post: productos de origen descontados, derivados ingresados una sola vez. Conservar sobrantes aptos no genera entrada nueva.

### CU15 — Consultar alertas y gestionar reposición (RF-08, RF-10, RF-21)
Actor: usuario según permiso. Flujo: consultar faltantes > trabajador puede solicitar reposición > dueño atiende > recepción resuelve alerta cuando supera mínimo. Alternos: solicitud existente, stock incierto; mostrar estado. Post: solicitud/alerta, no stock nuevo. WhatsApp futuro, no condición para la operación.

### CU16 — Consultar reportes e historial (RF-09, RF-14, RF-20, RF-26)
Actor: dueño. Flujo: seleccionar fechas/turnos y filtros > mostrar ventas registradas, producción confirmada vs plan, consumo de envases y movimientos > comparar periodos equivalentes. Alternos: sin datos o cobertura incompleta (mostrar N/D o parcial, no cero artificial). Post: lectura; no presentar utilidad ni pagos verificados.

### CU17 — Validar y registrar movimiento (RF-13)
Actor iniciador: caso de uso que modifica stock. Flujo: autenticar/autorizar > comprobar clave y huella de solicitud > bloquear saldos en orden estable > validar política de cantidades > insertar evento y líneas > actualizar proyección y alertas > confirmar. Alternos: mismo identificador y payload devuelve resultado original; mismo identificador y distinto payload es conflicto; fallo revierte transacción. Post: movimiento inmutable; trazabilidad y saldo consistentes.

### CU18 — Registrar medio de pago (RF-25)
Actor: vendedora/dueño durante CU06. Flujo: opcionalmente seleccionar efectivo o Yape; si no se indica, guardar sin especificar. Post: dato declarativo; no representa verificación bancaria.

## Secuencia crítica — confirmación de venta
```mermaid
sequenceDiagram
 actor V as Vendedora
 participant F as Frontend
 participant A as API
 participant D as PostgreSQL
 V->>F: Confirmar carrito
 F->>A: Solicitud con clave idempotente
 A->>D: BEGIN, reclamar clave y bloquear saldos
 alt Operación repetida
 D-->>A: Resultado original
 else Nueva operación válida
 A->>D: Venta, líneas, movimientos, saldo y alertas
 D-->>A: COMMIT
 else Conflicto de saldo estricto o precio
 A->>D: ROLLBACK
 end
 A-->>F: Resultado confirmado o conflicto
 F-->>V: Mostrar estado
```

## Pruebas transversales
- Venta simultánea de última unidad de bodega: una confirmación válida, otra conflicto.
- Producción no reportada: venta de elaborado permite conciliación pendiente bajo política validada; no inventa entrada.
- Reintento de recepción/venta después de desconexión: una sola operación.
- Medio de pago omitido: venta válida.
- Una vendedora intenta modificar precios llamando API: 403.
- Transformación: descontar origen y añadir derivado conjuntamente, o revertir ambos.
- Cambio de turno: historial y stock no se reinician.
- Plan de 500 y registro real de 480: entrada de 480.

Pendientes: catálogo, horarios, delegado de conteo y sobrantes, criterios alimentarios, política definitiva de stock incierto. Caja detallada y procesamiento de pagos excluidos. Diagramas fuente no renderizados ni validados por compilador PlantUML en esta sesión.
