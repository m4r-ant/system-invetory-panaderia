# Contratos API REST — v1 (diseño)
Prefijo objetivo /api/v1. JSON UTF-8, cookie de sesión. Las rutas reales de primera entrega pueden cubrir subconjunto. Precios en strings decimales PEN, cantidades enteras, fechas ISO, UUID. Nunca aceptar actor/rol como autoridad desde cliente. Clave idempotente para toda mutación operacional (Idempotency-Key o campo documentado). Autorizar en servidor.
## Convenciones
200 consulta/reintento, 201 creación, 400 inválido, 401 sin sesión, 403 permiso, 404 recurso, 409 stock/precio/clave distinta/versión, 429 límite, 500 genérico. Respuesta error {code,message,details?}; nunca stack ni secretos. Paginación y filtros con límite.
| Método/ruta objetivo | Permiso | Entrada / respuesta |
|---|---|---|
| POST /auth/login | público | username,password → perfil/sesión |
| POST /auth/logout | sesión | revoca cookie |
| GET /me | sesión | id,nombre,rol,áreas |
| GET /products | inventory.read | catálogo autorizado, saldo/confianza, precio |
| POST /products | catalog.manage | SKU,nombre,tipo,unidad,mínimo,vendible |
| POST /products/:id/prices | price.manage | amount |
| POST /inventory/initial | adjustment.approve | líneas positivas, motivo |
| POST /inventory/receipts | receipt.post | líneas {productId,quantity} |
| POST /inventory/depletions | depletion.post | líneas {productId,quantity} |
| GET /inventory/movements | own.history/all | filtros |
| POST /sales | sale.post | líneas {productId,quantity,expectedUnitPrice}, paymentMethod opcional |
| GET /sales | own.history/all | fecha,turno,paginación |
| POST /sales/:id/reverse | reversal.post | motivo |
| POST /production/plans | plan.manage | fecha,turno,metas |
| GET /production/plans | plan.read | fecha,turno |
| POST /production/records | production.post | producto, cantidad real, plan opcional |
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
{"lines":[{"productId":"uuid-real-del-producto","quantity":3,"expectedUnitPrice":"0.50"}],"paymentMethod":null}
```
Servidor calcula 1.50, guarda sale + líneas + movimiento y devuelve identificador, total, advertencias. Si precio cambió, 409 con nuevo precio y el cliente pide reconfirmación. Si bodega sin stock, 409. Para elaborado con déficit permitido, confirmar venta y marcar pendiente de conciliación. El cliente no indica total final ni stock. Timeout: misma clave y mismo payload; cambio de carrito requiere clave nueva. Mismo identificador con distinto payload: conflicto.
## Seguridad y versionado
Valida tipos/longitudes/cantidades y autorización por recurso; prohíbe escrituras de stock directas. Pruebas de contrato y concurrencia antes de producción. Versión futura de caja/pago no cambia historial de ventas existente.
