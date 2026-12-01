# Tercera entrevista — producción, ventas por peso, sobrantes y caja
Fecha: 2026-12-01. Complementa los documentos 01 y 02; prevalece sobre sus supuestos incompatibles. Estado: requisitos preliminares y decisiones de diseño propuestas.

## Confirmado
- El pan se vende por unidad y por peso. Falta identificar la modalidad de cada artículo y si alguno admite ambas.
- Los panes dulces sobrantes se guardan en bolsas para ralentizar el secado; según necesidad, se venden al día siguiente o se utilizan para pan molido o budín. Se describe la práctica existente, no una validación de aptitud sanitaria ni de vida útil.
- El dueño manda las cantidades de pan a elaborar. No se ha confirmado quién registra producción efectiva ni quién cuenta sobrantes.
- Las vendedoras comparten una caja y el dinero se reinicia al cambio de turno.
- El dueño quiere consultar desde su celular el importe vendido durante el día.
- Se mantienen inventario centralizado, registro de envases agotados, uso de celulares personales, recepción por dueño y alertas de reposición. Cobros integrados fuera del MVP.

## Requisitos refinados y nuevos (propuesta)
- RF-06: venta por unidad, peso o modalidades habilitadas por producto, con precio aplicado, cantidad, unidad, total y operador; confirmar transaccionalmente contra saldo disponible.
- RF-16: configurar precio vigente por modalidad de venta y unidad de precio; manejar peso en unidad base exacta y dinero en decimal; redondeo de moneda definido y validado; precio histórico inmutable.
- RF-17: producción real por artículo, cantidad obtenida, turno y fecha operativa. Vincular al plan cuando exista, permitir registrar diferencias; no confundir objetivo con producto obtenido.
- RF-18: registrar conteo físico de sobrantes, condición, ubicación si aplica y destino. Sobrantes aptos permanecen en inventario; no se crean dos veces al día siguiente.
- RF-20: panel móvil del dueño con ventas acumuladas por día/turno, importe registrado, producción planificada/real, sobrantes y tendencias. Diferenciar ventas de efectivo, otros medios y utilidad.
- RF-22: crear, asignar y modificar plan de producción por turno con historial; consultarlo por trabajadores autorizados.
- RF-23: registrar transformación de sobrantes aptos en pan molido o budín: descontar entrada real y registrar salida real en una transacción; no inferir rendimiento ni descontar nuevamente insumos ya reportados como agotados.
- RF-24: gestionar una sesión de caja compartida por turno, con apertura, fondo inicial, cierre, efectivo contado, diferencias y usuario responsable. No borrar ventas ni alterar inventario por cierre.
- RF-25: asociar venta a sesión de caja y vendedora; permitir registro manual del medio de pago si el cliente lo valida, sin procesar ni verificar transferencias. 
- RF-26: consultar ventas del turno y del día remotamente, con fecha operativa, último dato confirmado y permisos de administrador.
- RF-27: registrar destino de sobrante no apto como merma, separado de reutilización. Definir política validada de aptitud, fechas y trazabilidad antes de poner en producción.

## Reglas de negocio
1. Plan no incrementa stock; producción real confirmada sí. Venta descuenta terminado; agotamiento de envases descuenta insumo una sola vez.
2. Inventario de productos por peso requiere cantidad producida/contada compatible con gramos o kg; unidades enteras para productos por unidad. Si mismo SKU tiene ambas modalidades, definir unidad canónica y medición real o conversión validada; no asumir peso fijo por pieza.
3. Venta por peso: total = peso neto en kg x precio por kg; por unidad: cantidad x precio unitario. Aplicar política monetaria acordada en servidor; no confiar en total del cliente.
4. Saldo final = saldo inicial + recepciones + producción + transformación entrante - ventas - transformación saliente - mermas +/- ajustes. Conteo no implica venta ni merma automáticamente.
5. Sobrante apto reservado para mañana mantiene saldo sin duplicación. Transformar 10 panes en pan molido exige salida de esos 10 panes y entrada de cantidad real obtenida de pan molido. No inventar rendimiento.
6. No permitir vender y transformar simultáneamente las mismas existencias; proteger contra concurrencia, doble confirmación y reintentos. Registros tardíos y diferencias requieren revisión.
7. Caja compartida: cada venta conserva vendedora y sesión de caja. Al cambio de turno cerrar sesión, conservar historial y abrir nueva con fondo inicial. Inventario sigue compartido.
8. Ventas registradas no prueban efectivo recibido. Si se registra medio de pago, efectivo esperado = fondo inicial + cobros en efectivo registrados + otras entradas - retiros y devoluciones en efectivo registrados. Diferencia = efectivo contado - efectivo esperado. Sin datos completos mostrar estimación o no disponible. No sumar transferencias a efectivo.
9. Turno nocturno puede cruzar medianoche; definir fecha operativa con negocio y conservar timestamps reales. No reiniciar inventario ni historial de ventas a medianoche.
10. Sobrantes sujetos a aptitud alimentaria y trazabilidad validadas por negocio; no automatizar autorización de venta por el solo hecho de estar embolsados.

## Modelo conceptual adicional
- production_plans, production_plan_lines: fecha operativa, turno, creador, artículo, objetivo, unidad, estado e historial.
- production_records / production_lines: plan opcional, operador, cantidad buena real, unidad, momento, movimiento.
- product_sale_modes / product_prices: unidad de venta, precio decimal, unidad de precio, vigencia.
- cash_sessions: caja física compartida, turno, apertura/cierre, fondo, conteo, responsable, estado.
- cash_entries (si se confirma control de movimientos): tipo, importe, medio, motivo, operador.
- sales / sale_lines: cash_session_id, seller_id, timestamp, operational_date, modalidad, cantidad, unidad, precio histórico, total, estado.
- stock_counts / stock_count_lines: conteo real, condición y diferencia.
- transformations / transformation_inputs / transformation_outputs: artículos origen/destino, cantidades reales, unidad, fecha, operador y movimientos atómicos.
- Los movimientos de inventario siguen siendo el historial autoritativo. Lotes y fechas de aptitud pendientes de diseño validado.

## Criterios de aceptación iniciales
- Plan de 500, producción real de 480: solo 480 unidades ingresan.
- Venta de 350 g a S/12/kg: S/4.20, salida de 350 g (producto con stock por peso).
- Cierre y reapertura de caja: historial de ventas y saldo de inventario se mantienen.
- Sobrantes aptos de 20 unidades: aparecen como saldo siguiente sin nueva entrada. Si se transforman 10, esas 10 no quedan vendibles y el resultado real se ingresa una sola vez.
- Dos vendedoras intentan vender el mismo último producto: solo una operación válida.
- Dueño consulta ventas de varios turnos en un día, sin confundir total vendido con caja física ni ganancias.

## Pendientes concretos para cliente
- Catálogo: producto, modalidades, precio por unidad o kg, unidad de inventario, presentación, stock inicial, umbral y peso real cuando corresponda.
- ¿Los productos vendidos por peso se pesan al producirlos y al cierre? ¿Un mismo tipo de pan se vende por ambas modalidades? ¿Existen promociones/surtidos?
- ¿Quién registra producción real, sobrantes y transformación? ¿En qué momento se registra para que ventas no carezcan de stock?
- ¿La caja se vacía al cambio de turno o queda un fondo de sencillo? ¿Quién cierra y quién abre? ¿Registrar efectivo, Yape/Plin u otros medios manualmente sin verificar cobros?
- Horarios de turnos, fecha operativa, política de aptitud y caducidad, lotes, conectividad.
- Mantener diseño mobile-first y dashboard oscuro; ninguna pantalla ni backend implementado en este documento.

## Siguiente etapa recomendada
Consolidar una especificación única de requisitos con criterios de aceptación y matriz de permisos, después diseñar casos de uso, esquema PostgreSQL, contratos API y prototipos. Evitar más módulos no esenciales hasta validar catálogo y flujos con trabajadores.
