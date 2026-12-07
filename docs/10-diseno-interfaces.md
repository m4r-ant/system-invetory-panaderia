# Diseño UX/UI — Universal Panadería
## Principios y sistema visual
Mobile-first para empleados y dashboard adaptable para dueño. Español/PEN. Fondo #0B0D0C, panel #121614, superficie #171C19, borde #28332D, acento #B6F23A, texto #F3F5F2, secundario #9AA49D. Inter/Geist o fallback; cifras tabulares, bordes 8–12px, sin glassmorphism ni decoración. Iconos lineales Lucide. Marca UNIVERSAL PANADERÍA; NORTHSTAR fue referencia estética ficticia, no marca del negocio. Botones >=44 px en acciones frecuentes, foco visible, estados no solo por color. Sidebar en desktop, navegación accesible compacta en móvil.
## Inventario de páginas
| Ruta propuesta | Rol | Objetivo y controles |
|---|---|---|
| /login | Todos | usuario, contraseña, error genérico, enviar |
| /admin | Dueño | KPIs ventas registradas, alertas, actividad, planes; fecha |
| /admin/inventario | Dueño | tabla SKU, saldo, mínimo, confianza, filtro |
| /admin/catalogo | Dueño | alta SKU, precio, categoría, unidad, estado |
| /admin/recepcion | Dueño | buscar, cantidad, confirmar entrada |
| /admin/produccion | Dueño | fecha, turno, metas, publicar |
| /admin/reportes | Dueño | series históricas, filtros, cobertura |
| /admin/usuarios | Dueño | cuentas, roles, áreas, estado |
| /admin/conciliacion | Dueño | discrepancias, conteos, aprobar ajuste |
| /produccion | Panadero/pastelero/ayudante | metas asignadas y accesos rápidos |
| /produccion/consumo | Producción | favoritos, búsqueda, cantidad de envases terminados |
| /produccion/registro | Producción | resultado real opcional, fecha/turno |
| /produccion/sobrantes | Delegado | conteo, conservar/transformar/merma (tras política) |
| /ventas | Vendedora | catálogo, carrito, total, confirmar, medio opcional |
| /historial | Todos | operaciones propias o generales según permiso |
| /alertas | Autorizados | faltantes y solicitudes según permiso |
La implementación inicial puede concentrar páginas relacionadas en una misma ruta; documentar cuáles son funcionales.
## Wireframes textuales
### Dueño (escritorio)
Sidebar | header con contexto, fecha y perfil | KPI ventas registradas / alertas / producción registrada | tendencia por día | inventario crítico | actividad reciente. En móvil apilar. Mostrar N/D si faltan datos de producción. No presentar ingresos como utilidad.
### Producción (móvil)
Header área/turno | meta actual | botón primario Registrar insumo agotado | tarjetas insumos con unidad y +/- | resumen y confirmación | historial propio. Registrar producción visible pero no requerido. No usar campos de gramos para saco.
### Ventas (móvil)
Header | búsqueda/favoritos | cuadrícula de productos/precio | carrito accesible, +/- y total fijo | medio opcional efectivo/Yape/sin especificar | confirmar venta. Mostrar error de stock estricto; elaborado incierto se identifica sin bloquear venta real bajo política propuesta. Precios no editables por vendedora.
## Estados
Vacío: ayuda contextual; cargando: indicador; error: mensaje accionable; enviando: deshabilitar confirmación; confirmado: ID; incierto: recuperar/reintentar misma clave. Precio cambiado: mostrar nuevo precio y reconfirmar. Sin permisos: 403, no mostrar datos.
## Criterios de aceptación UX
Sin solapamiento en ancho 360px; tabla con scroll horizontal; foco visible; navegación y formulario por teclado; los controles de +/- limitan valores inválidos; total se recalcula en servidor; roles sin permisos no acceden ni por URL. Probar con 1 representante de cada rol y medir pasos/errores antes de liberar.

## Actualización visual
La dirección oscura anterior queda sustituida por el diseño claro cálido definido en [14-rediseno-inventario.md](14-rediseno-inventario.md): superficies marfil, tinta, verde salvia, encabezado Georgia y tabla agrupada. Las páginas conservan su lógica y estructura; el rediseño detallado se centra en inventario.
