# Rediseño de inventario
Referencia adjunta Stockwell 1536×1024: lateral ~16.5%, área principal ~83.5%, margen ~34 px; encabezado serif grande y etiqueta espaciada, búsqueda y botón a derecha; filtros en línea, tabla casi ancho completo con agrupación y miniaturas, bordes suaves, números centrados, paginación inferior. Se mantiene Universal, no se copia marca Stockwell. Iconos Lucide sustituyen fotos no disponibles; se omite bloque decorativo. Georgia/Arial locales. CSS cálido global sustituye tema oscuro; diseño detallado en inventario.
## Datos faltantes
Catálogo real, variantes, ubicaciones físicas diferenciadas, política de reservas, cantidades físicas/reservas por SKU y ubicación, mínimos, notas reales, fotos y marca final. Audiencia: dueño. Una tienda, inventario compartido, insumos por presentación y pan por unidades son datos confirmados.
## Rutas
/admin/inventario: consulta API existente; muestra saldo registrado si confianza permite, no presume reservado cero ni disponible; añadir enlaza a catálogo real.
/admin/inventario-demo: ejemplo explícitamente ficticio, 10 registros, 7 SKU, 6 grupos, ubicaciones simuladas. Cambios en memoria, se reinician al recargar; no escribe BD.
## Interacciones
Buscar producto/SKU/variante/ubicación/nota; categoría/ubicación/estado, ordenar por nombre o menor disponible del grupo; filtros reinician página y selección. Paginación 5 grupos, selección por grupo/página, desglose y sumas por unidad sin mezclar unidades. Alta local con SKU+ubicación único; ajuste negativo o cambio de reserva/nota en diálogo. Físico >= reservado >=0, enteros, disponible=físico-reservado. Guardado local inmediato con éxito/error, sin latencia ficticia. Escape/cancelar. Los filtros de disponibilidad no se ofrecen en real sin datos. Tabla desplazable a ancho estrecho, foco visible, reducción de movimiento.
## Límites
Sin migración de esquema ni cambios backend. Se conserva incertidumbre de elaborados. No se ha comprobado render exacto en navegador ni compilado aplicación; pruebas de reglas incluidas. No afirmar fidelidad píxel a píxel. Reservas y ubicaciones reales requieren validación del dueño antes de implementar.

## Resultado de pruebas de reglas
Ejecutadas 8 pruebas con Node 22.16.0 (node --test tests/inventory-demo.test.mjs): 8 aprobadas. Los hashes Git de la lógica y las pruebas coinciden con los publicados (955dc607 y d1ffa62d). Pruebas de navegador, compilación y ancho estrecho/ancho real pendientes: dependencias Next/React no instaladas en entorno de revisión. No se verificó el resultado visual píxel a píxel.
