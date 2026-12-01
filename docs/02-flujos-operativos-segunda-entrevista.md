# Segunda entrevista — alcance operativo MVP
Fecha: 2026-12-01. Complementa 01-levantamiento-requisitos-mvp.md y reemplaza sus supuestos contradictorios. Estado: levantamiento y propuestas, no implementación.

## Confirmado por el interlocutor
- Inventario compartido entre turnos y áreas de producción. Un saco iniciado por el turno nocturno y agotado por el siguiente se descuenta una sola vez, cuando se termina.
- Cada trabajador usa su celular personal.
- Las vendedoras deben calcular el precio en el celular y registrar la venta para actualizar inventario; los cobros siguen fuera del MVP.
- El dueño trae la mercadería. Se propone que confirme la recepción; falta validar quién puede sustituirlo.
- Interés en alertas por WhatsApp, además de alertas internas propuestas.
- Personal referido: un pastelero, dos ayudantes, dos panaderos, cuatro vendedoras; la distribución exacta de personal por turnos día/noche y si las cantidades son totales o por turno quedan por confirmar.
- Desea contar producción y sobrantes de panes/pasteles y observar tendencias históricas.
- El ejemplo de harina tiene una sola presentación grande; faltan catálogo, tamaños reales y precios que se pedirán a la panadería.

## Refinamiento de requisitos (propuesto)
RF-04: recepción por el dueño o delegado autorizado, con cantidades efectivamente recibidas.
RF-05: agotamiento de insumos por presentación; inventario único. Responsable del reporte no equivale a responsable de todo el consumo.
RF-06: registro por venta en celular, carrito con producto, cantidad, precio unitario y total calculado por servidor; borrador no descuenta stock, confirmación sí, una sola vez. Sin integración de cobros.
RF-16: gestionar precios vigentes por producto; conservar precio aplicado a cada línea histórica.
RF-17: registrar producción real por artículo, cantidad obtenida, turno y fecha operativa, sin recetas ni descuento automático de insumos.
RF-18: registrar conteo de sobrantes al cierre, distinguir saldo reutilizable y merma; no descontar sobrante apto por defecto.
RF-19: conciliar inventario teórico y físico; registrar diferencias y aprobar correcciones; no inferir ventas automáticamente de diferencias.
RF-20: panel histórico de producción, unidades vendidas, ventas registradas en PEN, sobrantes/mermas, agotamientos y alertas por fecha y producto; comparar periodos equivalentes, señalar ausencia de datos. Ventas registradas no equivalen a pagos conciliados ni utilidad.
RF-21: avisos de stock bajo por WhatsApp al dueño, sujetos a integración oficial, autorización, costes y disponibilidad; evitar avisos repetidos por el mismo episodio, conservar alertas internas aunque falle el envío.
RNF: diseño mobile-first, botones grandes, favoritos, sesión por usuario en su propio dispositivo, autorización en servidor, acceso HTTPS, bloqueo de reintentos duplicados y transacciones concurrentes. Conexión de trabajadores y procedimiento de contingencia pendientes.

## Flujos
Producción: registrar envases agotados al terminar; registrar unidades buenas obtenidas de cada producto por tanda o turno; ambos registros independientes. Insumos no se descuentan al registrar producción ni al vender pan.
Venta: seleccionar artículos, cantidades y presentación comercial; revisar total; confirmar venta registrada cuando la venta se realiza. No procesar ni validar pago. Venta confirmada crea movimientos de salida de bodega y/o terminados en transacción. Reintento devuelve venta original; falta de saldo genera conflicto para revisar, no inventar existencias.
Cierre: contar existencias reales aptas y mermas; comparar saldo inicial + producción/recepciones - ventas - mermas +/- ajustes. Sobrante apto permanece para el siguiente periodo. Diferencia requiere revisión, no venta ficticia. Pan vendido por paquetes, por unidad o por monto requiere regla de conversión validada.
Recepción: dueño registra artículos y cantidades recibidas; stock se incrementa al confirmar, no al solicitar compra.
Alertas: detectar cruce del mínimo de cada artículo, crear episodio visible, encolar aviso externo opcional, resolver al reponer por encima del umbral.

## Modelo conceptual adicional
products / presentations: SKU, tipo (insumo, terminado, mercadería), unidad de inventario, presentación, umbral; precio de venta si corresponde.
sales / sale_lines: responsable, fecha, turno, producto, cantidad, precio aplicado, total, estado.
production_records / production_lines: responsable, turno, fecha operativa, producto, cantidad buena, referencia.
stock_counts / stock_count_lines: fecha/corte, cantidad teórica, física apta, merma registrada, diferencia, responsable.
shifts: configuración y fecha operativa; evitar partir automáticamente un turno nocturno a medianoche.
alerts / notification_attempts: producto, umbral, episodio, estado, canal, intentos.
inventory_movements sigue siendo historial autoritativo; stock_balances actualizado en misma transacción. No separar balances por trabajador ni por turno; ubicaciones físicas se modelan solo si aportan información.

## Pendientes de cliente
- Catálogo real: nombre, presentación, unidad de control, precio de venta, stock inicial, mínimo, proveedor; datos de productos terminados y formatos de venta.
- ¿Pan se vende por unidad, paquetes (p. ej. X por S/1), peso o monto variable? ¿Cómo gestionar surtidos?
- ¿Quién registra producción y cuenta sobrantes, y cuándo? ¿Qué se hace con sobrantes aptos al día siguiente?
- Confirmar personal y horas de turnos, permisos de recepción/ajustes.
- Confirmar conexión a internet y qué hacer en contingencia.
- Confirmar lotes/vencimientos y procedimiento de conteos.
- Confirmar canal/número autorizado para WhatsApp y presupuesto de integración, sin registrar secretos en GitHub.
- No asumir pesos, precios, volúmenes ni historial reales hasta recibirlos.

Fuera del MVP: cobros integrados, conciliación bancaria, facturación, ERP/recetas exactas, múltiples tiendas. La dirección visual oscura existente se conserva como referencia, con navegación móvil por rol.
