# Levantamiento de requisitos — Universal Panadería
Fecha: 2026-12-01 | Estado: propuesta funcional para validación

## Información confirmada por el interlocutor
- Una sola tienda, con panadería, pastelería y bodega; elaboración propia de pan y pasteles.
- Actualmente producción solicita insumos faltantes por mensajes al jefe. Bodega anota productos vendidos; ventas de pan se estiman a partir de sobrantes y se conserva el resultado final de dinero.
- Objetivo prioritario: mejorar el control de inventario y automatizar la reposición sin añadir registros minuciosos al trabajo diario.
- Cada trabajador debe disponer de una interfaz de acuerdo con su área.
- Producción registra presentaciones completas cuando se agotan (p. ej. un saco de harina o dos cajas de manteca), aunque su uso haya comenzado antes. No registra cada consumo parcial.
- Bodega registra cantidades vendidas.
- Cobros y POS quedan para una fase posterior; no se ha confirmado una integración de pagos.
- No se declaró un problema crítico particular de pérdidas, robos o vencimientos.

## Alcance MVP propuesto
RF-01 Autenticación individual y permisos por área.
RF-02 Catálogo de artículos con unidad de control, presentación, área de uso, stock mínimo y estado activo.
RF-03 Carga inicial mediante conteo físico.
RF-04 Recepción de cantidades compradas/recibidas por presentación.
RF-05 Registro rápido de agotamiento de insumos, individual o agrupado al cierre.
RF-06 Registro de cantidades de mercadería vendida, individual o acumulado al cierre según flujo validado.
RF-07 Consulta de existencias registradas por artículo.
RF-08 Alertas por umbral de reposición configurable.
RF-09 Panel administrativo con historial, responsable, fecha, área, saldos y alertas.
RF-10 Solicitudes de reposición y gestión por el jefe (propuesto).
RF-11 Conteo y ajuste autorizado con motivo, conservando historial.
RF-12 Corrección de registro erróneo mediante movimiento compensatorio.
RF-13 Prevención de movimientos duplicados y saldos negativos; registrar en una transacción.
RF-14 Consulta/filtrado de movimientos por área, artículo y periodo.
RF-15 Registro de merma separado de agotamiento por uso o venta (propuesto).

## Flujos
Producción: seleccionar artículo > indicar número de presentaciones terminadas > revisar > confirmar. La fecha efectiva y el responsable quedan registrados. El saldo disminuye solo cuando se reporta agotamiento; no al abrir.
Bodega: seleccionar productos y cantidades vendidas > confirmar salida sin procesar dinero.
Administrador: recibir alerta de stock bajo > revisar saldo y solicitudes > ordenar reposición > registrar recepción efectiva. La solicitud o compra pendiente no aumenta el saldo.
Corrección: solicitar revisión > autorización > movimiento compensatorio auditable.
Si una presentación se utiliza en más de un área y el stock es compartido, se descuenta una sola vez; área identifica origen del registro, no necesariamente almacén separado.

## Reglas y limitaciones
- Stock registrado = saldo inicial + entradas - salidas +/- ajustes. En producción representa envases no reportados como agotados, no kilogramos disponibles exactos.
- Un envase abierto puede estar casi vacío; no mostrar el saldo multiplicado por contenido nominal como cantidad real. Opcional futuro: marcar abiertos sin descontar, sujeto a validación.
- Cada artículo tiene unidad de control explícita (saco, caja, botella, paquete, etc.). Si hay varias presentaciones, definir equivalencias o SKUs distintos.
- El umbral se configura por artículo y debe contemplar consumo esperado, plazo de entrega y saldo parcial desconocido.
- Confirmar una operación una sola vez; nunca editar directamente un saldo publicado sin movimiento.
- Usuarios solo operan en áreas autorizadas; auditoría y ajustes bajo permisos.
- No deducir ventas, ingresos ni rentabilidad reales del consumo de harina o de salidas de mercadería sin precios y datos suficientes.
- No exigir recetas, órdenes de producción, cobros, facturación ni múltiples sucursales en MVP.
- Caducidades, lotes y trazabilidad: validar necesidad y captura viable antes de cerrar el diseño; no se descartan obligaciones aplicables.
- Integración de pagos futura: preferir confirmación verificable de proveedor, API o evento autenticado. Una lectura de notificación por IA no equivale a confirmación bancaria y no debe autorizar cobros por sí sola.

## Interfaces propuestas
- Panadería: favoritos/búsqueda de insumos, cantidades agotadas, confirmación rápida, historial propio.
- Pastelería: mismo flujo, catálogo de su área.
- Bodega: productos y cantidades vendidas, confirmación rápida, historial.
- Jefe: existencias registradas, alertas, compras/recepciones, ajustes, catálogo, usuarios y reportes.
- Un solo sistema responsive, pantallas y permisos según rol; no cuatro aplicaciones independientes.

## Modelo conceptual mínimo
users, roles, areas, user_areas, products, presentations, product_areas, stock_balances, inventory_movements, movement_lines, replenishment_requests (si se valida), audit_events.
Un saldo por unidad de control y ubicación real validada; cada movimiento incluye tipo, responsable, fecha efectiva, fecha registro, área, motivo y cantidades. La política de lotes se definirá antes de migraciones definitivas.

## Decisiones pendientes
1. ¿Stock compartido entre panadería y pastelería o insumos separados físicamente?
2. ¿Bodega anota cada venta o consolida cantidades por turno/día?
3. ¿Quién recibe compras y confirma entradas? ¿Quién aprueba ajustes?
4. ¿Trabajadores usan celular propio, teléfono compartido o PC? ¿Conexión disponible?
5. ¿Se necesita distinguir envases abiertos? ¿Hay presentaciones distintas del mismo insumo?
6. ¿Cuántos trabajadores/turnos y qué artículos se controlan? ¿Se exige lote y vencimiento?
7. ¿Productos terminados de producción y ventas estimadas están dentro del MVP o solo insumos y mercadería?
8. ¿Alertas solo en dashboard o notificación externa? ¿A quién?
9. Definir stock mínimo, conteo inicial y frecuencia de conciliación por artículo.

Este documento actualiza el alcance preliminar sin eliminar la conversación histórica. No constituye una implementación ni una especificación aprobada.
