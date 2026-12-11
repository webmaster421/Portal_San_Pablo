# 05 - Base de datos

## Estado
**Implementado y verificado en esquema/código (no en BD viva).**

## Motores y separación
- **PostgreSQL 16**: base principal de API/negocio (`docker-compose.yml`, `apps/api/prisma/schema.prisma`).
- **SQLite**: base interna de Payload CMS (`apps/cms/src/payload.config.ts`, `.env.example`).
- **Separación**: adecuada por responsabilidad (CMS editorial vs API de consumo), con sincronización por API/HMAC.

## Modelo Prisma (PostgreSQL)

### Entidades
- `BackendCheck` (tabla de diagnóstico).
- `Category` (1:N con `Product`, 1:N con `Subcategory`).
- `Product` (N:1 opcional con `Category`, N:M con `Subcategory`, N:M con `Tag`).
- `Subcategory` (N:1 con `Category`, N:M con `Product`).
- `Banner` (entidad independiente).
- `Tag` (N:M con `Product`).

### Relaciones y restricciones relevantes
| Relación | Tipo | Regla | Evidencia |
|---|---|---|---|
| Category -> Product | 1:N | `Product.categoryId` nullable, `onDelete: Restrict` | `schema.prisma` |
| Category -> Subcategory | 1:N | `Subcategory.categoryId` requerido, `onDelete: Restrict` | `schema.prisma` |
| Product <-> Subcategory | N:M | implícita Prisma | `schema.prisma` |
| Product <-> Tag | N:M | implícita Prisma | `schema.prisma` |
| Category.payloadId | único | mapea identidad CMS | `@unique` |
| Product.payloadId / slug | únicos | idempotencia sync y URL pública | `@unique` |
| Subcategory.payloadId / slug | únicos | idempotencia sync y URL pública | `@unique` |
| Tag.payloadId / slug | únicos | idempotencia sync y URL pública | `@unique` |
| Banner.payloadId | único | idempotencia sync | `@unique` |

### Índices observados
- Category: `payloadId`, `slug`, `active`, `featured`, `order`.
- Product: `status`, `isNew`, `createdAt`, `categoryId`.
- Subcategory: `payloadId`, `slug`, `categoryId`, `published`, `showOnHome`, `order`.
- Banner: `payloadId`, `active`, `order`, `activationDate`, `deactivationDate`.
- Tag: `payloadId`, `slug`, `active`.

## Migraciones
Evidencia: `apps/api/prisma/migrations/*` (10 migraciones + lock).
- Crea `BackendCheck`, `Product`, `Category`, `Banner` y evoluciones.
- Agrega `mobileImageUrl` a banner, campos home de categoría, author opcional.
- Agrega subcategorías y relación M:N producto-subcategoría.
- Agrega fechas de programación de banners.
- Agrega `Tag` y relación M:N producto-tag.

**Observación:** no se ejecutó `prisma migrate status`; no se verifica si BD local está al día.

## Integridad y consistencia

### Fortalezas
- Unicidad por `payloadId` y `slug` para entidades sincronizadas.
- FKs y `Restrict` evitan borrado de categoría con dependencias.
- Uso de `upsert` por `payloadId` en sync (idempotencia base).
- Soft delete/desactivación lógica en API/CMS sync.

### Riesgos / hallazgos

| Elemento | Estado | Evidencia | Hallazgo | Riesgo | Impacto | Recomendación | Prioridad |
|---|---|---|---|---|---|---|---|
| `Product.isbn` sin unique | Parcial | `schema.prisma` (sin `@unique`) | ISBN no está forzado único en BD | Duplicados de catálogo | SEO/operación confusa, duplicados comerciales | Definir regla de negocio e índice/unique si aplica | P1 |
| `Product.price` como `Int` | Parcial | `schema.prisma` (`price Int`) | Solo enteros (COP) | Limitación multi-moneda/decimales | Refactor futuro costoso | Documentar decisión; si se expande, migrar a decimal/centavos formalizado | P2 |
| Campos comerciales en producto (price/inventory/tax/weight) | Parcial | `schema.prisma`, `sync.service.ts` | Sync producto ignora campos SAP en update pero los usa en create por defaults | Drift entre fuente SAP futura y datos actuales | Inconsistencia de precios/inventario | Definir ownership por campo (SAP vs CMS) y bloquear edición/sync según corresponda | P1 |
| Denormalización `categoryName` | Parcial | `Product.categoryName` + `categoryId` | Doble fuente para nombre de categoría | Desalineación nombre/id | Filtros/visualización inconsistente | Mantener solo referencia canónica o sincronizar de forma estricta | P2 |
| `keywords` array + relación `tags` | Parcial | `Product.keywords String[]`, `tags Tag[]` | Dos mecanismos de etiquetado | Ambigüedad semántica | Búsqueda/filtros inconsistentes | Consolidar estrategia (tags relacionales como fuente principal) | P2 |
| Reconciliación productos `where payloadId not undefined` | Riesgo | `sync.service.ts` | Filtro no idiomático para "no nulo" (debería ser `not: null`) | Conteo/reconciliación incorrecta | Desactivaciones masivas o métricas erróneas | Corregir criterio y agregar pruebas | P1 |
| Borrado físico en CMS vs soft delete en API | Parcial | hooks `afterDelete` CMS; API desactiva | Dependencia de hook para consistencia | Si falla hook, queda huérfano | Catálogo inconsistente | Cola de eventos + reconciliación periódica | P1 |
| Escalabilidad de consultas | Parcial | índices base presentes | No hay índices compuestos para patrones de filtro complejos (`status,visible,categoryId,createdAt`) | Degradación con volumen | Lentitud catálogo | Revisar planes reales y agregar índices compuestos según uso | P2 |
| SQLite CMS en mismo host | Riesgo operativo | `payload.config.ts` sqlite | Adecuado para dev; limitado para HA/concurrencia | Bloqueos/escala limitada | Riesgo en producción | Migrar CMS a DB administrada en prod (según estrategia) | P1 |

## Escalabilidad y preparación para crecimiento
- El esquema soporta catálogo básico con categorías/subcategorías/tags y banners.
- Para crecimiento (miles de productos, más atributos, variantes, inventario por sede, órdenes), faltan entidades y decisiones: `ProductVariant`, `Inventory`, `Order`, `OrderItem`, `Payment`, `User/Customer`, `PriceList`, auditoría de sync/eventos.
- La separación CMS/API es útil, pero la sincronización actual necesita robustez (outbox/cola/reintentos persistentes).

## Recomendaciones DB prioritarias
1. **P1:** Definir ownership de campos comerciales vs editoriales y restringir escritura/sync.
2. **P1:** Corregir y probar reconciliación por `payloadId` nulo/no nulo.
3. **P1:** Definir regla de unicidad para ISBN (o alternativa de negocio).
4. **P2:** Consolidar `keywords` vs `tags` y revisar denormalización `categoryName`.
5. **P2:** Evaluar índices compuestos para listados públicos reales. 

## Limitaciones
- No se inspeccionó la BD real ni volumen de datos.
- No se verificó ejecución de migraciones en entorno objetivo. 
