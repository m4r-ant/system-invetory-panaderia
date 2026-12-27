# Contratos API REST — v1 (diseño)
Prefijo objetivo /api/v1. JSON UTF-8, cookie de sesión. Las rutas reales de primera entrega pueden cubrir subconjunto. Precios en strings decimales PEN, cantidades enteras, fechas ISO, UUID. Nunca aceptar actor/rol como autoridad desde cliente. Clave idempotente para toda mutación operacional (Idempotency-Key o campo documentado). Autorizar en servidor.
## Convenciones
200 consulta/reintento, 201 creación, 400 inválido, 401 sin sesión, 403 permiso, 404 recurso, 409 stock/precio/clave distinta/versión, 429 límite, 500 genérico. Respuesta error {code,message,details?}; nunca stack ni secretos. Paginación y filtros con límite.
| Método/ruta objetivo | Permiso | Entrada / respuesta |
|---|---|---|
| POST /auth/login | público | username (usuario o correo registrado),password → perfil/sesión |
| GET /auth/google | público | redirige a Google |
| GET /auth/google/callback | público | regreso de Google; abre sesión solo si el correo está confirmado en una cuenta activa |
| POST /auth/google/code | público | otp del dueño después de Google |
| POST /auth/logout | sesión | revoca cookie |
| POST /auth/recover | público | username (usuario o correo). Responde igual exista o no la cuenta; envía un código solo si tiene correo confirmado |
| POST /auth/recover/confirm | público | username, code, password. Cambia la contraseña y cierra las sesiones de la cuenta |
| GET /account/email | sesión | correo propio y si está confirmado |
| POST /account/email/send | sesión | envía otro código (1 por minuto, 5 por hora) |
| POST /account/email/confirm | sesión | code (15 minutos, 5 intentos) |
| GET /account-emails | dueño | correos por cuenta; en modo de prueba, también el buzón |
| POST /users/:id/email | dueño | email, o null para quitarlo. Cambiarlo exige confirmarlo de nuevo |
| GET /me | sesión | id,nombre,rol,áreas |
| GET /products | inventory.read | catálogo autorizado, saldo/confianza, precio |
| POST /products | catalog.manage | SKU,nombre,tipo,unidad,mínimo,vendible |
| POST /products/:id/prices | price.manage | amount |
| POST /inventory/initial | adjustment.approve | líneas positivas, motivo |
| POST /inventory/receipts | receipt.post | líneas {productId,quantity} |
| POST /inventory/depletions | depletion.post | líneas {productId,quantity} |
| GET /inventory/movements | own.history/all | filtros |
| POST /products/:id/code | catalog.manage | code, expectedCode; reemplaza el código del producto |
| GET /cash/current | vendedoras | caja abierta, pedidos y, para la líder, productos por contar al cerrar |
| POST /cash/open | vendedoras | shift (day/night), openingCents; quien abre es la líder |
| POST /cash/close | líder, o dueño con motivo | sessionId, countedCents, note, leftovers {productId,version,kept,waste,transformed} |
| POST /cash/events | líder | kind (supplier/purchase/withdrawal/deposit/other), amountCents, note; other lleva direction in/out/none |
| POST /cash/events/:id/void | líder, turno abierto | — |
| GET y POST /categories, POST /categories/:id | dueño | lista; crear o renombrar con name |
| POST /products/:id/category | dueño | categoryId o null |
| GET /cash/sessions | dueño | 20 turnos recientes con totales, diferencia y sobrantes |
| POST /sale-orders | vendedora que no es líder | líneas con expectedUnitPriceCents, note opcional; no reserva stock |
| POST /sale-orders/:id/charge | líder | paymentMethod; registra la venta |
| POST /sale-orders/:id/cancel | líder o quien lo envió | — |
| POST /stock-notices/seen | dueño | through (último aviso visto) |
| POST /sales | líder del turno, con caja abierta | líneas {productId,quantity,expectedUnitPriceCents}, paymentMethod cash o yape |
| GET /sales | own.history/all | fecha,turno,paginación |
| POST /sales/:id/reverse | dueño, o líder en su turno abierto | motivo, returned |
| POST /production/plans | plan.manage | fecha,turno,metas |
| GET /production/plans | plan.read | fecha,turno |
| POST /production/records | production.post | producto, turno, fecha de hoy o ayer, actual (null si solo hubo pérdidas), wasted y wasteReason, plan opcional |
| GET /production/records | propio, o todo para el dueño | 50 registros recientes con lo recibido |
| POST /production/deliveries/:id/receive | vendedoras | received, note; afterCount si el producto se contó después de prepararlo. Aquí entra al stock |
| GET /production/leftovers | producción y dueño | sobrantes separados por usar |
| POST /production/leftovers | producción | batchIds y, o bien productId, actual, date, shift, o bien discardReason |
| GET /production/suggestions?date= | dueño | cantidades sugeridas y en qué se basan |
| POST /production/suggestions/approve | dueño | date, líneas {productId,shift,target,suggested}; crea los pedidos |
| POST /low-notices | producción | productId de un insumo que queda poco |
| POST /low-notices/dismiss | dueño | productId |
| POST /users/:id/area | dueño | area (bakery/pastry) de un ayudante |
| POST /stock-counts | count.submit | corte, líneas y versión |
| POST /stock-counts/:id/approve | adjustment.approve | motivo, versión |
| POST /inventory/waste | waste.post | cantidades,motivo |
| POST /inventory/transformations | transformation.post | entradas/salidas reales y origen |
| GET /alerts | alerts.read | episodios activos |
| POST /replenishment-requests | replenishment.request | SKU,cantidad opcional |
| GET /reports/summary | reports.read.all | desde,hasta,turno |
| GET /operations/:key | sesión | resultado propio si confirmado |
## Ejemplo venta
```json
{"lines":[{"productId":"uuid-real-del-producto","quantity":3,"expectedUnitPriceCents":50}],"paymentMethod":"cash"}
```
Servidor calcula 1.50, guarda sale + líneas + movimiento y devuelve identificador, total, advertencias. Si precio cambió, 409 con nuevo precio y el cliente pide reconfirmación. Si bodega sin stock, 409. Para elaborado con déficit permitido, confirmar venta y marcar pendiente de conciliación. El cliente no indica total final ni stock. Timeout: misma clave y mismo payload; cambio de carrito requiere clave nueva. Mismo identificador con distinto payload: conflicto.
## Seguridad y versionado
Valida tipos/longitudes/cantidades y autorización por recurso; prohíbe escrituras de stock directas. Pruebas de contrato y concurrencia antes de producción. Las ventas anteriores a la caja por turnos conservan cash_session_id nulo.
