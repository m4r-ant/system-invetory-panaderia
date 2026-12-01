# Arquitectura de software — ADR-001
Estado: propuesta adoptada para la base de desarrollo. Revisión 0.1.
## Decisión
Next.js App Router + React + TypeScript (interfaz y Route Handlers), PostgreSQL mediante driver pg, SQL versionado, CSS responsive y Lucide. Un solo servicio web modular más base de datos. Cambia la propuesta NestJS/Prisma: para una tienda y pocos usuarios, una sola aplicación reduce despliegues, CORS, duplicación de autenticación y mantenimiento. NestJS/Prisma siguen siendo opciones si crece el sistema. No afirmar que esta elección sea la única válida.
## Contexto y contenedores
```mermaid
flowchart LR
 D[Dueño] -->|HTTPS| W[Aplicación Next.js]
 P[Producción] -->|HTTPS| W
 V[Ventas] -->|HTTPS| W
 W --> UI[Pages y componentes por rol]
 UI --> API[Route Handlers]
 API --> S[Servicios de dominio]
 S --> R[Repositorios y transacciones]
 R --> DB[(PostgreSQL)]
 S -. futuro .-> O[Outbox]
 O -. futuro .-> WA[WhatsApp oficial]
```
## Módulos y dependencias
Auth/RBAC, catálogo, inventario/recepción/agotamiento, ventas, planes/producción, conciliación/mermas, alertas/reportes. UI no accede directamente a PostgreSQL; las rutas autentican y validan antes de invocar operaciones de dominio. Ventas y producción llaman al núcleo de movimientos; reportes leen proyecciones e historial. No crear un inventario por rol.
## Estructura objetivo
app/ rutas y layouts; app/api/ contratos; components/ UI; lib/ auth, db, domain y validación; db/ SQL y datos demo; docs/ documentación; tests/ casos. La primera implementación puede agrupar servicios; refactorizar por módulo antes de ampliar complejidad.
## Seguridad
Credenciales con scrypt o Argon2/bcrypt; salt aleatorio. Sesiones opacas con token aleatorio y hash persistido; cookie HttpOnly, SameSite, Secure en HTTPS, expiración. Validación de origen/CSRF, rate limiting de login antes de producción, permisos verificados servidor, revocar sesión al desactivar, no exponer hashes o tokens. SQL parametrizado; nunca conectar navegador directo a BD. Variables de entorno no versionadas.
## Consistencia y concurrencia
Cada operación usa idempotencia por actor + clave + hash, bloqueos de filas en orden estable, revalidación de precio y saldo, documento y movimiento atómicos. Stock incierto de elaborados no se presenta como físico. Historial append-only con correcciones justificadas. Conteos requieren corte y revisión.
## Entornos
Local: Node, PostgreSQL vía Docker opcional, variables .env.local, migración, seed ficticio. QA: base separada, ejecutar pruebas con usuarios y concurrencia. Producción: hosting Node/HTTPS + PostgreSQL privado/administrado; backups, TLS, logs sin secretos, alertas, migración revisada, rollback de app y plan de recuperación DB. No desplegar demo como aplicación comercial.
## Disponibilidad
Wi-Fi existente; modo conectado. Ante timeout, reintentar misma clave, verificar resultado. Contingencia manual y conciliación posterior. PWA instalable posible después; no prometer offline por añadir manifiesto.
## Alternativas
Next + NestJS: más separación y despliegues, útil para equipo grande o clientes externos. Laravel + React/Inertia: válido si mantenimiento PHP. Monolito modular es adecuado ahora; no microservicios ni colas distribuidas hasta necesidad.
