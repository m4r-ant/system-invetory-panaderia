# Gestión simplificada V2 — primera iteración
- Seis secciones del dueño: Inicio, Inventario, Ventas, Producción, Reportes y Configuración; barra inferior móvil.
- Inicio con ventas registradas, pedidos de producción y lista de compras calculada por mínimos de productos con saldo conocido. No estima ganancias ni pagos conciliados.
- Inventario Bodega/Taller con búsqueda, filtros, detalle, entradas y conteos; vista técnica avanzada disponible. Conserva SKU, permisos, stock incierto, transacciones y auditoría. La demostración se retira del menú de uso cotidiano.
- Ventas recientes: hasta 50 registros con responsable, importe, medio declarado y líneas, solo para dueño. La nueva venta usa la operación existente.
- Producción: lenguaje sencillo, registro de cantidad preparada opcional.
- Next.js: solo configura allowedDevOrigins para hosts LAN explícitos; conserva la validación de origen de la API. Mitigación de desarrollo, no solución confirmada de hidratación.
## Validación pendiente
Ejecutar npm run typecheck, npm test y npm run build; verificar login, recarga directa de /admin, móvil, entradas, conteos, ventas, permisos y red local. Sin migración SQL ni seed adicional. No incorpora caja, anulaciones, mermas, WhatsApp ni reportes por turno.
