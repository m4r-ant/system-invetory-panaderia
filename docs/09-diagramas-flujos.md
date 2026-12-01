# Diagramas de procesos y comportamiento
Flujos TO-BE propuestos. El diagrama UML completo está en 05 y ERD en 06. Mermaid se usa por legibilidad en GitHub.
## AS-IS vs TO-BE
```mermaid
flowchart LR
 A[Falta insumo] --> B[Mensaje al dueño] --> C[Compra]
 D[Agotamiento] --> E[Registro móvil] --> F[Stock central] --> G[Alerta] --> H[Recepción confirmada]
```
## Recepción y consumo
```mermaid
flowchart TD
 A[Dueño recibe mercadería] --> B[Seleccionar SKU y cantidad]
 B --> C{Confirmación válida}
 C -->|No| B
 C -->|Sí| D[Entrada y saldo]
 E[Trabajador termina envase] --> F[Registrar cantidad agotada]
 F --> G{Saldo estricto suficiente}
 G -->|Sí| H[Salida y saldo]
 G -->|No| I[Revisión]
 D --> J[Evaluar mínimo]
 H --> J
 J --> K{Saldo bajo}
 K -->|Sí| L[Alerta interna]
 K -->|No| M[Disponible registrado]
```
## Venta
```mermaid
flowchart TD
 A[Seleccionar artículos] --> B[Calcular total]
 B --> C[Confirmar venta realizada]
 C --> D{Precio vigente coincide}
 D -->|No| B
 D -->|Sí| E{Política stock}
 E -->|Estricto insuficiente| F[Conflicto y revisión]
 E -->|Elaborado incierto| G[Registrar déficit documental]
 E -->|Válido| H[Guardar venta y movimiento]
 G --> H
 H --> I[Actualizar saldo e historial]
 I --> J[Mostrar número de venta]
```
## Plan y producción
```mermaid
flowchart TD
 A[Dueño asigna meta] --> B[Trabajador consulta]
 B --> C[Elaboración real]
 C --> D{Decide reportar}
 D -->|Sí| E[Registrar resultado real]
 E --> F[Entrada de producto]
 D -->|No| G[Dato desconocido]
 G --> H[Venta real y conciliación si falta evidencia]
 F --> H
```
## Conciliación
```mermaid
stateDiagram-v2
 [*] --> SinInicializar
 SinInicializar --> Registrado: conteo inicial
 Registrado --> Incierto: falta cobertura o déficit
 Incierto --> EnRevision: conteo o dato tardío
 EnRevision --> Incierto: evidencia insuficiente
 EnRevision --> Registrado: corrección aprobada
```
## Sobrantes (propuesta, validar aptitud)
```mermaid
flowchart TD
 A[Contar sobrantes] --> B{Aptitud validada}
 B -->|Desconocida| C[Bloquear/revisar]
 B -->|No apto| D[Merma]
 B -->|Apto| E{Destino}
 E -->|Conservar| F[Sin entrada duplicada]
 E -->|Transformar| G[Salida origen + entrada derivado real]
```
## Estados de venta y operación incierta
```mermaid
stateDiagram-v2
 [*] --> Borrador
 Borrador --> Enviando: confirmar
 Enviando --> Confirmada: éxito
 Enviando --> Incierta: timeout
 Incierta --> Confirmada: recuperar resultado
 Incierta --> Enviando: misma clave
 Enviando --> Borrador: conflicto
 Confirmada --> Revertida: corrección autorizada
```
## Secuencia: agotamiento
```mermaid
sequenceDiagram
 actor P as Trabajador
 participant UI as Celular
 participant API as Servidor
 participant DB as PostgreSQL
 P->>UI: Seleccionar y confirmar
 UI->>API: POST agotamiento + clave
 API->>DB: Bloquear saldo y validar
 API->>DB: Movimiento, saldo, alerta
 DB-->>API: Commit
 API-->>UI: Resultado
 UI-->>P: Confirmación
```
## Navegación por rol
```mermaid
flowchart TD
 L[Login] --> R{Rol}
 R -->|Dueño| A[Dashboard]
 R -->|Producción| P[Plan y agotamiento]
 R -->|Vendedora| V[Venta rápida]
 A --> I[Inventario y recepción]
 A --> G[Planes y reportes]
 P --> E[Producción opcional]
 V --> H[Historial propio]
```
