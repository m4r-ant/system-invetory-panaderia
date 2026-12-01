# Plan de pruebas, entregas y próximos pasos
Estado inicial: diseño, no pruebas ejecutadas por este documento.
| ID | Caso | Resultado esperado |
|---|---|---|
| T01 | Login válido/inválido, usuario desactivado | acceso solo válido, sesión revocada |
| T02 | Vendedora solicita endpoint admin | 403 |
| T03 | SKU duplicado o unidad histórica modificada | rechazo |
| T04 | Inicial y recepción confirmada | saldo aumenta por cantidad real |
| T05 | Reintento de recepción tras timeout | un documento |
| T06 | Dos turnos comparten saco | una salida al terminar; no kg ficticios |
| T07 | Cambio precio durante carrito | reconfirmar, precio histórico estable |
| T08 | Dos ventas simultáneas última unidad estricta | una válida, otra conflicto |
| T09 | Venta elaborado con producción pendiente | salida íntegra, discrepancia visible |
| T10 | Medio omitido, doble clic, pago Yape declarativo | venta única, sin verificación bancaria |
| T11 | Cruce mínimo y reposición | episodio único, resolver al superar |
| T12 | Solicitud de reposición | no suma stock |
| T13 | Conteo con movimiento posterior | detectar corte obsoleto |
| T14 | Corrección autorizada o producción tardía | no duplicar, mantener historial |
| T15 | Merma vs conservar apto | solo merma altera cantidad |
| T16 | Plan 500 y sin producción | ninguna entrada, dato desconocido |
| T17 | Registrar 480 y reintentar | +480 una vez |
| T18 | Transformar sobrante | origen y derivado atómicos |
| T19 | Cambio de turno/fecha | no borrar stock ni historial |
| T20 | Reportes con datos parciales | distinguir plan, real y ventas |
| T21 | Notificación futura falla | alerta interna permanece |
| T22 | Restaurar backup de QA | datos verificables |
| T23 | Móvil 360px, teclado, foco | controles usables |
| T24 | Inyección y sesión caducada | validación y rechazo |
## Plan por entregas
E0 Diseño: documentos 04–12, revisión de supuestos.
E1 Base web: navegación, sesiones, roles, catálogo, PostgreSQL y seeds ficticios.
E2 Núcleo vertical: recepción, agotamiento, venta, saldo, idempotencia, alertas y consultas. Pruebas T04–T12.
E3 Producción: plan/registro opcional, conciliación, conteos, sobrantes y trazabilidad validada.
E4 Reportes: tendencias, filtros, cobertura y exportación.
E5 Piloto: catálogo real, conteo inicial, usuarios reales fuera de Git, pruebas móviles, seguridad y restauración; aprobación.
E6 Futuro: caja, pagos, WhatsApp, pronóstico.
## Definición de terminado
Código revisado; build/typecheck exitoso; migraciones ejecutadas en base descartable; tests unitarios e integración verdes; permisos y errores probados; documentación y demo; no secretos; aceptación del dueño para uso comercial. No confundir archivo publicado con funcionalidad probada.
## Bloqueos
Catálogo/precios, turnos, permisos delegados, lotes/vida útil, política de conciliación y conectividad de contingencia. No impiden diseñar ni crear una base demo, sí bloquean despliegue comercial.
