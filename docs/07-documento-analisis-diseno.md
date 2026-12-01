# Documento de análisis y diseño del sistema (DADS)
**Universal Panadería** | v0.5 | 1 de diciembre de 2026 | Estado: diseño base para implementación, pendiente de aprobación del negocio.

## 1. Resumen ejecutivo
Aplicación web interna, mobile-first, para una tienda que elabora pan y pasteles y comercializa mercadería de bodega. El objetivo no es sustituir toda la operación con un ERP: es controlar inventario, ventas registradas, planificación y tendencias con mínima fricción para los empleados. El dueño puede consultar desde fuera de la tienda. Cada trabajador usa su celular; existe Wi-Fi. El sistema utiliza una base central, identidad individual y permisos por rol.

## 2. Antecedentes y diagnóstico AS-IS
Producción pide insumos por mensajes cuando faltan; los sacos se comparten entre turnos. El reporte debe ocurrir cuando se termina una presentación completa, incluso si varios trabajadores la utilizaron. Ventas de bodega se anotan, pan se estima por sobrantes y dinero final. El dueño compra/trae mercadería e indica metas de producción. Hay caja compartida y se deja vuelto entre turnos; se acepta efectivo y Yape. No se ha comunicado un problema crítico concreto: se busca mejorar control y visibilidad.

## 3. Objetivo y alcance TO-BE
Objetivo general: registrar entradas, agotamientos, ventas y eventos de producción con trazabilidad suficiente para reposición y decisiones del dueño.
Objetivos específicos: reducir registros manuales repetitivos, mostrar faltantes oportunamente, permitir venta por unidad con total automático, comparar periodos, preservar historial y detectar discrepancias. Indicadores propuestos para piloto: tiempo de registro de agotamiento y venta, porcentaje de ventas registradas, diferencias conteo/registro, cobertura de producción. Metas cuantitativas pendientes de medir con usuarios; no inventar baseline.
Incluye: identidad, catálogo, recepción, saldo compartido, agotamiento, ventas por unidad, planes, producción efectiva opcional, conteo/ajuste, alertas internas, reportes; sobrantes y transformación como extensión del MVP tras validar aptitud. Medio de pago opcional.
Excluye: pagos electrónicos procesados/verificados, caja detallada (fondo/retiros/arqueo), facturación, contabilidad, recetas exactas, venta de pan por peso, múltiples tiendas y sincronización offline completa. WhatsApp es extensión condicionada a proveedor/coste/consentimiento.

## 4. Stakeholders y actores
Dueño: autoridad y administrador. Panadero, pastelero y ayudante: operan insumos/planes y producción opcional según área y permiso. Vendedora: registra venta, consulta catálogo y sus operaciones. Servicio de mensajería futuro. Número exacto por turno no validado. No cuentas compartidas ni acceso público al negocio.

## 5. Requisitos y trazabilidad
El catálogo detallado de RF-01–RF-27 y criterios de aceptación se encuentra en [04](04-especificacion-consolidada-mvp.md). Los 18 CU, permisos y alternos se detallan en [05](05-casos-de-uso-y-permisos.md). Esta matriz resume la relación con diseño y verificación:
| Área | RF | CU | Verificación |
|---|---|---|---|
| Identidad | 01 | 01–02 | T01,T02 |
| Catálogo/precios | 02,16 | 03 | T03,T07 |
| Recepción/inicial | 03,04 | 04 | T04,T05 |
| Agotamiento | 05 | 05 | T06 |
| Ventas | 06,13,25 | 06,17,18 | T07–T10 |
| Consulta y alertas | 07,08,09,10 | 07,15,16 | T11,T12 |
| Conteo y corrección | 11,12,19 | 11,12,17 | T13,T14 |
| Mermas | 15,27 | 13 | T15 |
| Producción | 17,22 | 08–10 | T16,T17 |
| Sobrantes | 18,23,27 | 11,14 | T15,T18 |
| Historial/reportes | 14,20,26 | 16 | T19,T20 |
| WhatsApp | 21 | 15 (extensión) | T21 |
| Caja detallada | 24 | Diferido | Fuera MVP |
Pruebas: [12](12-pruebas-roadmap.md).

## 6. Reglas de negocio
RN01 Una sola existencia por SKU; área/turno identifica origen de operación.
RN02 Unidad de control fija por SKU; cantidades enteras para unidades/envases; el catálogo real podrá exigir otro diseño.
RN03 Envase abierto no se descuenta. Agotamiento se registra una sola vez. Saldo de envases no equivale a kg disponibles.
RN04 Toda variación de saldo procede de movimiento publicado, con responsable, fecha, tipo y cantidad.
RN05 Recepción únicamente por cantidades efectivamente recibidas; solicitud no es entrada.
RN06 Plan no aumenta stock; producción real opcional, ausencia es desconocido.
RN07 Venta usa precio vigente e histórico inmutable; servidor recalcula; cambios de precio exigen reconfirmación.
RN08 Para mercadería/insumos estrictos no se admite saldo negativo. Para elaborados con registro incompleto, una venta real puede generar déficit documental y estado incierto, sujeto a piloto; nunca inventar producción.
RN09 Conteo es evidencia; ajuste requiere aprobación y corte consistente. Movimientos tardíos anteriores a conteo no deben duplicarse.
RN10 Conservar sobrantes aptos no crea stock. Transformación descuenta origen e ingresa producto real resultante. Merma es salida separada; validar política alimentaria y lotes antes de uso real.
RN11 Medio de pago nulo válido; venta no prueba pago ni utilidad. No gestionar caja en MVP.
RN12 Reintentos son idempotentes; toda operación relacionada se confirma atómicamente.
RN13 Cambios de turno no reinician inventario ni historial. Fecha operativa de turno nocturno configurable.
RN14 Umbral por producto; alerta interna única por episodio. Resolver al reponer por encima del mínimo; distinguir saldo incierto.
RN15 Corrección por contramovimiento autorizado; nunca borrar historia publicada.

## 7. Requisitos no funcionales y restricciones
RNF01 Usabilidad móvil: flujo principal accesible con una mano, botones grandes, favoritos y búsqueda; validar con trabajadores.
RNF02 Accesibilidad: etiquetas, foco, contraste y estados textuales, navegación por teclado.
RNF03 Seguridad: hash de contraseña, cookie de sesión HttpOnly/Secure en producción, expiración/revocación, autorización servidor, validación y protección frente a abuso. HTTPS.
RNF04 Integridad: transacciones, bloqueo en orden estable, cantidades/precios validados, idempotencia y auditoría.
RNF05 Disponibilidad: MVP conectado; ante fallo informar resultado incierto y recuperar operación; contingencia manual acordada.
RNF06 Privacidad: datos mínimos, no teléfonos/nombres reales ni secretos en Git. Retención de registros acordada.
RNF07 Rendimiento: objetivo propuesto p95 de operación común <2 s bajo carga representativa; medir, no garantizar sin pruebas.
RNF08 Recuperación: backups automáticos y prueba de restauración; RPO/RTO a acordar.
RNF09 Mantenibilidad: módulos, migraciones versionadas, contratos y pruebas de regresión.
RNF10 Reportes: distinguir datos ausentes, parciales y confirmados, conservar fecha y zona local.

## 8. Diseño del sistema
[08](08-arquitectura.md): arquitectura modular, componentes, decisiones y despliegue. [06](06-modelo-relacional-postgresql.md): ERD y diccionario lógico. [09](09-diagramas-flujos.md): procesos, secuencias, estados. [10](10-diseno-interfaces.md): navegación y criterios de cada página. [11](11-contratos-api.md): HTTP, validaciones y errores. [12](12-pruebas-roadmap.md): pruebas y entregas.
Se propone una única aplicación Next.js con API de servidor y PostgreSQL para reducir infraestructura; sustituye la opción anterior Next + NestJS por una decisión revisable, sin dividir en microservicios. Mantener dominios separados para poder extraer backend después si resulta necesario.

## 9. Modelo de información y seguridad
Entidades de acceso (usuarios/roles/permisos/áreas), catálogo (SKU, unidad, mínimo, precios), stock (movimientos, líneas, saldo), venta, producción (plan/registro), conciliación (conteo/caso), alertas/auditoría. El ledger es autoritativo; saldo proyectado se deriva de él. Separar saldo registrado de disponibilidad física. El administrador controla recepción, precios, usuarios y ajustes; trabajadores no acceden a ventas globales ni a permisos administrativos.

## 10. Riesgos y mitigación
| Riesgo | Impacto | Acción |
|---|---|---|
| Empleados no registran producción | Stock de elaborados incierto | No bloquear ventas reales, marcar discrepancia y conciliar |
| Doble reporte físico del mismo saco | Saldo incorrecto | Confirmación, historial por turno y corrección; idempotencia cubre reintentos, no dos reportes independientes |
| Wi-Fi/Internet cae | Atención interrumpida | Contingencia manual, recuperar clave, evitar duplicados |
| Catálogo incompleto | Precios/stock erróneos | Validación y conteo inicial antes de piloto |
| Venta/transformación de sobrante no apto | Riesgo sanitario | Política y trazabilidad validadas; no automatizar aptitud |
| Acceso no autorizado | Exposición comercial | Identidad, permisos, sesiones y pruebas |
| Notificaciones externas costosas | Costos imprevistos | Alertas internas primero |
| Alcance creciente | Retraso | Entregas verticales, caja/pago diferidos |

## 11. Validación y aceptación
Piloto con dueño y representantes de producción y ventas: simular recepción, dos turnos usando mismo saco, venta múltiple, reintento, faltante, plan sin registro, conteo y conciliación. Registrar incidencias, medir tiempos y acordar ajustes. No usar en producción hasta aprobar seguridad, respaldo, catálogo, reglas de stock incierto y alimentos.

## 12. Pendientes de cliente y supuestos
Catálogo, precios, stock inicial, mínimos, horarios, responsable de conteo, condiciones de conservación, lotes/fechas, autorizaciones delegadas, regla de ofertas (p. ej. varios panes por un sol), unidad de productos no-pan, política de pago futuro y WhatsApp. Datos demo no son información real. La arquitectura y diseño de páginas son propuestas adoptadas para avanzar, no aceptación final por el dueño.

## 13. Plan de trabajo
1. Consolidar análisis y arquitectura. 2. Diseñar interfaz y flujos por rol. 3. Implementar autenticación, catálogo, inventario y ventas. 4. Plan y registro opcional. 5. Conciliación, reportes, sobrantes y alertas. 6. Pruebas, piloto, despliegue y operación. Ver backlog y estado real en README/12.
