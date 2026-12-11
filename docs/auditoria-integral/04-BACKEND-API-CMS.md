# 04 - Backend, API y CMS

## Estado
**Implementado y verificado (MVP funcional).** Existe API modular NestJS + CMS Payload con sincronización HMAC. Hay brechas de robustez (validación, observabilidad, contratos y algunos endpoints de diagnóstico).

## Backend NestJS

### Organización modular
Módulos registrados en `AppModule` (`apps/api/src/app.module.ts`):
- `HealthModule`
- `BackendCheckModule`
- `PrismaModule`
- `ProductModule`
- `CategoriesModule`
- `BannersModule`
- `SubcategoriesModule`
- `TagsModule`

Patrón observado: controller + service + module por dominio; sync de productos en subcarpeta `products/sync`.

### Endpoints (inventario verificado por código)

| Método | Ruta (bajo `/api/v1`) | Auth | Propósito | Evidencia |
|---|---|---|---|---|
| GET | `/health` | Pública | Healthcheck con prueba DB (`SELECT 1`) | `health/health.controller.ts` |
| GET | `/backend-check` | Pública | Lista registros `BackendCheck` (debug) | `backend-check/backend-check.controller.ts` |
| GET | `/products` | Pública | Lista productos publicados y visibles | `products.controller.ts` |
| GET | `/products/slug/:slug` | Pública | Detalle producto por slug (publicable) | `products.controller.ts` |
| GET | `/products/category/:categoryId` | Pública | Catálogo por categoría con filtros/paginación/meta | `products.controller.ts/service.ts` |
| GET | `/products/subcategory/:subcategoryId` | Pública | Catálogo por subcategoría con filtros/paginación/meta | `products.controller.ts/service.ts` |
| GET | `/products/:id` | Pública | Detalle por ID (publicable) | `products.controller.ts` |
| POST | `/products` | `AdminApiKeyGuard` | Crea producto | `products.controller.ts` |
| PATCH | `/products/:id` | `AdminApiKeyGuard` | Actualiza producto | `products.controller.ts` |
| DELETE | `/products/:id` | `AdminApiKeyGuard` | Soft delete (`visible=false`,`status=draft`) | `products.controller.ts` |
| POST | `/sync/products` | `HmacAuthGuard` | Upsert sync producto (Payload→API) | `products/sync/sync.controller.ts` |
| PATCH | `/sync/products/:payloadId/deactivate` | `HmacAuthGuard` | Desactivación lógica producto | `products/sync/sync.controller.ts` |
| POST | `/sync/products/reconcile` | `HmacAuthGuard` | Reconciliación huérfanos por snapshot | `products/sync/sync.controller.ts` |
| GET | `/categories` | Pública | Lista categorías activas y destacadas (`featured`) | `categories.controller.ts/service.ts` |
| GET | `/categories/slug/:slug` | Pública | Categoría activa por slug | `categories.controller.ts` |
| GET | `/categories/:id` | Pública | Categoría activa por ID | `categories.controller.ts` |
| POST | `/sync/categories` | `HmacAuthGuard` | Upsert sync categoría | `category-sync.controller.ts` |
| PATCH | `/sync/categories/:payloadId/deactivate` | `HmacAuthGuard` | Desactivar categoría | `category-sync.controller.ts` |
| POST | `/categories/sync/categories` | `HmacAuthGuard` | **Duplicado** de upsert categoría | `categories.controller.ts` |
| GET | `/banners` | Pública | Banners activos/vigentes por fecha | `banners.controller.ts/service.ts` |
| POST | `/sync/banners` | `HmacAuthGuard` | Upsert sync banner | `banner-sync.controller.ts` |
| PATCH | `/sync/banners/:payloadId/deactivate` | `HmacAuthGuard` | Desactivar banner | `banner-sync.controller.ts` |
| GET | `/subcategories` | Pública | Subcategorías publicadas (filtros categoryId/showOnHome) | `subcategories.controller.ts` |
| GET | `/subcategories/slug/:slug` | Pública | Subcategoría publicada por slug | `subcategories.controller.ts` |
| GET | `/subcategories/category/:categoryId` | Pública | Subcategorías por categoría | `subcategories.controller.ts` |
| GET | `/subcategories/:id` | Pública | Subcategoría publicada por ID | `subcategories.controller.ts` |
| POST | `/sync/subcategories` | `HmacAuthGuard` | Upsert sync subcategoría | `subcategory-sync.controller.ts` |
| PATCH | `/sync/subcategories/:payloadId/deactivate` | `HmacAuthGuard` | Desactivar subcategoría | `subcategory-sync.controller.ts` |
| GET | `/tags` | Pública | Tags activos | `tags.controller.ts` |
| GET | `/tags/:slug/products` | Pública | Productos por tag con paginación | `tags.controller.ts` |
| GET | `/tags/:slug` | Pública | Tag por slug | `tags.controller.ts` |
| POST | `/sync/tags` | `HmacAuthGuard` | Upsert sync tag | `tag-sync.controller.ts` |
| PATCH | `/sync/tags/:payloadId/deactivate` | `HmacAuthGuard` | Desactivar tag | `tag-sync.controller.ts` |

### Validaciones y manejo de errores
- **Positivo:** validaciones manuales de IDs numéricos, campos obligatorios en sync, conflictos Prisma `P2002` traducidos a `ConflictException` en varios servicios.
- **Brechas:**
  - No hay `ValidationPipe` global (`main.ts` lo importa pero no lo usa).
  - DTOs son `interface` (no runtime validation/decorators).
  - `main.ts` parsea body manualmente y ante JSON inválido asigna `{}` (silencioso).
  - No hay filtro global de excepciones ni formato de error estandarizado.
  - `GET /products` sin paginación/filtros (potencial respuesta grande).

### Seguridad de API (estado)
- CORS allowlist por env (fallback localhost).
- Admin API key guard para mutaciones de productos.
- HMAC guard para sync.
- Sin rate limiting, sin Helmet, sin auth RBAC.

## CMS Payload

### Configuración
- `payload.config.ts`: SQLite adapter (`file:./payload.db`), `push:false`, editor lexical, `PAYLOAD_SECRET` obligatorio, admin user `users`, timezone `America/Bogota`.
- Colecciones registradas: `Users`, `Categories`, `Subcategories`, `Media`, `Products`, `Banners`, `Tags`.

### Collections / modelo editorial

| Collection | Campos clave / comportamiento | Access control | Hooks sync | Evidencia |
|---|---|---|---|---|
| Users | Auth habilitado, hook sanitiza timestamps | Auth por defecto Payload (admin) | No sync | `Users.ts` |
| Categories | name/slug/active/featured/order/image | read público; CUD autenticado | afterChange upsert; afterDelete deactivate | `Categories.ts` |
| Subcategories | name/slug/published/showOnHome/order/category req | read público; CUD autenticado | afterChange upsert; afterDelete deactivate | `Subcategories.ts` |
| Products | muchos campos editoriales/comerciales, slug, tags relación, validación categoría/subcategoría | read público solo `status=published` (anon); autenticado ve todo | beforeChange/afterChange complejos; afterDelete deactivate | `Products.ts` |
| Banners | image/mobileImage, active, schedule dates, link/alt | read público; CUD autenticado | afterChange upsert; afterDelete deactivate | `Banners.ts` |
| Tags | name/slug/SEO/active/productIsbns utilitario | read público; CUD autenticado | afterChange upsert + asociación por ISBN; afterDelete deactivate | `Tags.ts` |
| Media | upload local `uploads/media`, MIME imágenes | read público; CUD autenticado | No sync | `Media.ts` |

### Capacidades editoriales verificadas
- Gestión de catálogo y contenidos sin tocar código: sí (campos/colecciones/admin Payload).
- Slugs y validaciones básicas en CMS: sí.
- Programación de banners por fechas: sí (validación en CMS y filtro en API).
- Asociación de tags por ISBN desde admin de Tags: sí (hook afterChange).

### Sincronización CMS → NestJS
- Cliente: `apps/cms/src/sync/nestjs-sync.ts`.
- Firma: HMAC-SHA256 con timestamp epoch seconds.
- Reintentos: 3 intentos con espera exponencial (`2s`, `4s` entre reintentos); no reintenta 4xx excepto 409/429.
- Mapeo producto: resuelve IDs/objetos de relación (category/subcategories/tags/image) y normaliza payload.
- Errores: capturados/logueados en hooks; no revierten operación CMS.

### Hallazgos CMS/API

| Hallazgo | Riesgo | Impacto | Prioridad |
|---|---|---|---|
| Sync no transaccional/cola durable (solo retry en proceso) | Pérdida de eventos ante caída/red/proceso | Inconsistencia CMS vs PostgreSQL | P1 |
| `afterDelete` de producto envía desactivación usando `Number(id)` (posible mismatch de tipo/contrato) | Desactivación fallida silenciosa | Huérfanos en API | P2 |
| Duplicidad endpoint sync categorías | Contrato ambiguo | Integraciones inconsistentes | P2 |
| Producto en CMS contiene campos comerciales (precio/inventario/impuestos/peso) pero API sync los ignora en update (ownership parcial) | Confusión editorial/operativa | Datos mostrados/editados sin efecto real | P1 |
| `Tags` hook de asociación por ISBN usa `limit: 500` y carga amplia | Escala limitada | Omisiones en catálogos grandes / performance admin | P2 |
| Endpoint `backend-check` expuesto públicamente | Exposición innecesaria | Superficie ataque / ruido | P2 | 

## Limitaciones
- No se ejecutaron endpoints ni se validó respuesta real HTTP.
- No se verificó estado de colas/reintentos en ejecución porque no existe cola persistente en código. 

