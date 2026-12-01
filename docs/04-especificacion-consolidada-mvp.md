# Especificación consolidada del MVP — Universal Panadería
Fecha: 2026-12-01 | Versión 0.4 | Estado: alcance de trabajo preliminar; pendiente de validación de detalles por el negocio.
Este documento prevalece ante contradicciones de las entrevistas 01, 02 y 03; se conserva el historial.

## Decisiones confirmadas en cuarta entrevista
- El usuario corrige la modalidad del pan: venta por unidades. No incluir venta por peso de pan en el MVP. No se confirma modalidad de otros artículos; validar catálogo.
- El dueño indica cantidades a elaborar; registro de producción efectiva por trabajador opcional, no obligatorio. Responsable de conteo de sobrantes sin confirmar.
- Se recibe Yape y efectivo; registrar venta es prioritario, indicar medio de pago no es obligatorio. No verificar ni procesar pagos en MVP.
- Al cambiar turno queda dinero para vuelto; detalle de caja se agregará posteriormente.
- Wi-Fi disponible en la tienda; trabajadores usan celulares propios.
- Precios reales y catálogo pendientes de entrega.

## Alcance consolidado
Una tienda, inventario de insumos compartido entre áreas y turnos. Panadería/pastelería elaboran y registran presentaciones completas agotadas, no gramos consumidos. Bodega y ventas registran productos vendidos desde celular mediante calculadora. Dueño trae mercadería y supervisa existencias, ventas, producción planificada y tendencias. Sobrantes aptos pueden conservarse, venderse o transformarse; no aptos se registran como merma. Reglas de aptitud, fechas y trazabilidad deben validarse antes del uso real. No inferir que guardar en bolsas garantiza aptitud.

## Requisitos funcionales y criterios de aceptación
| ID | Requisito | Criterio de aceptación mínimo | Prioridad |
|---|---|---|---|
| RF-01 | Autenticación individual | Trabajador autorizado inicia sesión y accede solo a funciones permitidas. | Alta |
| RF-02 | Catálogo | Dueño crea artículo, unidad de control, presentación, categoría, áreas, mínimo y precio si vendible. Desactivar conserva historial. | Alta |
| RF-03 | Inventario inicial | Conteo inicial confirmado genera movimiento auditable sin duplicar saldo. | Alta |
| RF-04 | Recepción | Dueño confirma cantidad realmente recibida; suma stock una vez. | Alta |
| RF-05 | Insumo agotado | Turno noche usa medio saco, mañana lo termina: se descuenta solo un saco al reportarlo; responsable es quien reporta, no quien consumió todo. | Alta |
| RF-06 | Venta por unidad | Carrito en móvil calcula total usando precios vigentes; confirmación registra venta, operador y salida asociada una sola vez. | Alta |
| RF-07 | Existencias | Muestra saldo registrado, unidad, estado de confianza y último registro. | Alta |
| RF-08 | Alertas internas | Al alcanzar mínimo configurable se genera alerta sin duplicar episodio. | Alta |
| RF-09 | Panel administrador | Dueño consulta existencias, ventas registradas y alertas remotamente. | Alta |
| RF-10 | Solicitud de reposición | Trabajador puede avisar de faltante; dueño revisa y gestiona. Solicitud no incrementa stock. | Media |
| RF-11 | Conteos y ajustes | Conteo físico compara con saldo registrado; ajuste autorizado conserva motivo y auditoría. | Alta |
| RF-12 | Correcciones | Anulación o corrección autorizada registra contramovimiento, sin eliminar historial. | Alta |
| RF-13 | Consistencia | Reintento no duplica; operaciones simultáneas se serializan por saldo; stock conocido no queda negativo. Excepción de producción incierta se gestiona según política abajo. | Alta |
| RF-14 | Historial | Dueño filtra por fecha, producto, tipo de movimiento, área, usuario y turno. | Alta |
| RF-15 | Mermas | Registrar salida por pérdida con motivo y cantidad; no confundir con venta ni consumo normal. | Media |
| RF-16 | Precios | Administrador modifica precio vigente; ventas previas conservan precio aplicado; dinero en decimal. | Alta |
| RF-17 | Producción efectiva opcional | Plan de 500 no equivale a 500 existentes. Si se confirman 480, solo 480 ingresan. No registrar equivale a desconocido, no cero. | Alta (función disponible; uso opcional) |
| RF-18 | Sobrantes | Conteo y condición; sobrante apto no se duplica al día siguiente. | Media |
| RF-19 | Conciliación | Conteo o producción faltante resuelve discrepancias con historial; diferencias no se convierten automáticamente en ventas. | Alta |
| RF-20 | Reportes históricos | Comparar periodos equivalentes; indicar cobertura incompleta; mostrar importe vendido y unidades por artículo, producción confirmada y plan por separado. | Alta |
| RF-21 | WhatsApp | Notificación externa al dueño condicionada a integración oficial, coste y autorización; alertas internas operan sin ella. | Extensión |
| RF-22 | Plan de producción | Dueño define metas por artículo/turno; trabajador consulta; conservar cambios. | Alta |
| RF-23 | Transformación | Sobrante apto utilizado para budín/pan molido sale una vez y entra cantidad real del producto resultante, en una transacción. | Media |
| RF-24 | Caja detallada | Apertura, fondo, retiros, cierre y diferencias por turno. | Diferido V1.1 |
| RF-25 | Medio de pago opcional | Venta puede guardar efectivo, Yape o sin especificar; no requiere procesar/verificar dinero ni sesión de caja en MVP. | Media |
| RF-26 | Ventas remotas | Dueño consulta ventas registradas del día y por turno, incluso fuera de tienda. | Alta |
| RF-27 | Destino de sobrantes | Diferenciar conservar, transformar o merma según aptitud validada. | Media |

## Política propuesta de inventario y conciliación (validar en piloto)
- Insumos y mercadería con saldo conocido: bloquear salidas superiores al saldo; validar en servidor y transacción. Unidades de control de insumos son envases no reportados como agotados, no kilos exactos.
- Productos elaborados con producción opcional: un plan jamás genera entrada. Para no impedir atención, venta real puede confirmarse aunque no haya producción registrada suficiente; guardar salida y déficit documental de manera explícita, marcar saldo de confianza desconocida / pendiente de conciliación; nunca presentar el déficit como cantidad física ni crear entrada ficticia. Registrar operador, fecha y motivo de discrepancia. Cuando se confirme producción pendiente o conteo físico autorizado, conciliar sin duplicar movimientos. Separar saldo contable/teórico, saldo físico confirmado y estado de calidad de datos. Esta excepción no aplica a mercadería de stock estricto. Probar ventas concurrentes, registros atrasados, conciliación parcial y conteos con movimientos posteriores.
- Confirmación de producción y conteo son opcionales en operación ordinaria según necesidad; responsable de sobrantes por acordar. No se calcula merma ni tasa real de venta/producción cuando los datos de producción faltan; indicar cobertura de registros y no imputar cero.
- Registrar ventas sin medio de pago es válido. Reportes muestran ventas registradas, no pagos confirmados ni utilidades. No sumar medios desconocidos a efectivo.
- Turnos operativos pueden cruzar medianoche; horarios y fecha operativa pendientes. Inventario e historial nunca se reinician.
- Venta por peso, si se requiere para otros artículos, necesita unidad canónica y medición real; no habilitarla sin validación.

## Roles propuestos
Dueño: administra catálogo, precios, usuarios, entradas, planes, reportes y ajustes; puede operar funciones autorizadas. Panadero/pastelero/ayudante: consultar plan y registrar agotamiento, producción efectiva opcional y sobrantes/transformaciones si autorizado. Vendedora: registrar ventas, consultar catálogo y disponibilidad, corregir por autorización. Cuenta individual y áreas configurables; permisos comprobados en servidor, no solo ocultar botones. Responsable de ajustes/conteo delegado pendiente.

## Requisitos no funcionales
Mobile-first (celulares personales); interfaz español y PEN, dirección visual oscura existente. HTTPS, contraseñas con hash seguro, sesiones revocables, acceso por rol, auditoría y datos mínimos. Transacciones atómicas e idempotencia; recuperación ante respuesta incierta, no repetir venta. Wi-Fi disponible no garantiza continuidad: MVP conectado, mostrar error y permitir recuperación de operación; definir contingencia manual. Respaldos con restauración probada. Reportes con timestamp real y fecha operativa, sin inferir datos faltantes. Pruebas con trabajadores antes de liberar.

## Diseño técnico propuesto, no implementado
Monolito modular con Next.js/React/TypeScript para frontend, NestJS para API, PostgreSQL, Prisma. Evaluar si un único servicio Next.js simplifica operación antes de cerrar stack. Entidades principales: users, roles, areas, shifts, products, presentations, prices, inventory_movements, movement_lines, stock_balances, production_plans, production_plan_lines, production_records, sales, sale_lines, stock_counts, transformations, alerts, audit_events, idempotency_keys. Incluir estado de conciliación por producto y registros de discrepancia para stock de producción incierta. Cash_sessions/cash_entries quedan diferidos.
Módulos siguientes: casos de uso UML, matriz de permisos detallada, modelo relacional, API, prototipos por rol, pruebas y despliegue. No implementar caja detallada ni procesamiento de pagos sin nueva validación.

## Pendientes concretos
Catálogo real (nombres, categorías, presentación/unidad, precio, cantidad inicial, mínimo), horarios y distribución de personal, responsable de conteos/sobrantes, manejo de lotes y vida útil, validación de política de conciliación para producción opcional, recepción y correcciones autorizadas, reglas de redondeo/precios de conjuntos, productos no-pan vendidos por peso, condiciones de WhatsApp y contingencia. Datos ficticios para desarrollo, sin publicar datos personales ni secretos. Detalles de fondo de caja y pagos quedan para siguiente versión.
