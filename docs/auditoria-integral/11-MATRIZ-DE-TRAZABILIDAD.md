# 11 - Matriz de trazabilidad

Leyenda de estado:
- **IV** = Implementado y verificado
- **IP** = Implementado parcialmente
- **DNV** = Documentado pero no verificado en runtime
- **NI** = No implementado
- **PV** = Pendiente de validación

| ID | Requerimiento / Área | Estado | Evidencia (archivo/componente) | Hallazgo | Pendiente |
|---|---|---|---|---|---|
| ARQ-01 | Monorepo con apps separadas (web/api/cms) | IV | `pnpm-workspace.yaml`, `apps/web`, `apps/api`, `apps/cms` | Estructura clara por aplicación | Definir paquetes compartidos si crece |
| ARQ-02 | Next.js consume API NestJS (no Payload directo) | IV | `apps/web/services/api-client.ts`, `services/*.service.ts` | Servicios web apuntan a `/api/v1` en NestJS | Formalizar contrato OpenAPI |
| ARQ-03 | CMS administra contenido y sincroniza a API | IV | `apps/cms/src/collections/*`, `apps/cms/src/sync/nestjs-sync.ts` | Hooks afterChange/afterDelete sincronizan entidades | Añadir cola durable/outbox |
| ARQ-04 | PostgreSQL para API y SQLite para CMS | IV | `apps/api/prisma/schema.prisma`, `docker-compose.yml`, `apps/cms/src/payload.config.ts` | Separación por responsabilidad implementada | Evaluar SQLite CMS para producción |
| ARQ-05 | Diagrama/flujo arquitectónico | IP | `docs/architecture/diagrams/*`, este informe | Hay diagramas SDD previos y diagrama nuevo de auditoría | Validar contra despliegue real |
| API-01 | Prefijo API versionado `/api/v1` | IV | `apps/api/src/main.ts` | `setGlobalPrefix('api/v1')` | Mantener versionado en cambios futuros |
| API-02 | Endpoints públicos catálogo | IV | `products.controller.ts`, `categories.controller.ts`, `subcategories.controller.ts`, `tags.controller.ts`, `banners.controller.ts` | Lecturas públicas disponibles | Paginar `GET /products` |
| API-03 | Endpoints admin de productos protegidos | IV | `products.controller.ts`, `common/guards/admin-api-key.guard.ts` | POST/PATCH/DELETE protegidos por API key | Migrar a auth/RBAC robusto |
| API-04 | Endpoints sync protegidos por HMAC | IV | `products/sync/hmac-auth.guard.ts`, `*-sync.controller.ts` | Firma HMAC + timestamp verificados | Añadir anti-replay/idempotency key |
| API-05 | Validación runtime uniforme | IP | `main.ts`, DTOs en `products/dto/*` | Validación manual; DTOs interface; no ValidationPipe global | Implementar ValidationPipe + class-validator |
| API-06 | Manejo global de errores/logs | IP | `main.ts`, servicios con `Logger` | Excepciones Nest por defecto; logs básicos | Exception filter y logging estructurado |
| API-07 | Rate limiting / Helmet | NI | `apps/api/src/main.ts` | No se observan controles | Añadir throttling y helmet |
| API-08 | Endpoint debug público `backend-check` | IV (riesgo) | `backend-check.controller.ts` | Endpoint público expone datos de tabla | Restringir/eliminar |
| CMS-01 | Colecciones de catálogo configuradas | IV | `apps/cms/src/collections/*.ts` | Users/Categories/Subcategories/Products/Banners/Tags/Media | Revisar campos SAP vs editoriales |
| CMS-02 | Access control CMS | IV | Access en colecciones | Lectura pública selectiva; mutaciones autenticadas | Revisar permisos granulares por rol |
| CMS-03 | Sincronización Payload→NestJS | IV | `collections/* hooks`, `sync/nestjs-sync.ts` | Upsert/deactivate por hooks con HMAC | Cola durable y monitoreo |
| CMS-04 | Gestión de medios | IP | `Media.ts`, `uploads/media` | Upload local imágenes JPEG/PNG/WebP | S3/object storage para prod |
| CMS-05 | UX editorial para contenidos sin código | IV | Colecciones + admin Payload | Campos administrables desde CMS | Capacitación/editorial guidelines SEO |
| SYNC-01 | Idempotencia por `payloadId` | IV | `sync.service.ts`, servicios categorías/tags/subcategorías/banners | Upsert por `payloadId` | Añadir idempotencia por evento |
| SYNC-02 | Soft delete / deactivate en sync | IV | `sync.service.ts`, `deactivate*InNestJS` | Desactivación lógica en vez de borrado físico | Confirmar semántica por entidad |
| SYNC-03 | Reconciliación huérfanos productos | IP | `sync.controller.ts` `/products/reconcile`, `sync.service.ts` | Existe flujo con safeguards; criterio `payloadId not undefined` dudoso | Corregir filtro y testear |
| SYNC-04 | Duplicidad ruta sync categorías | IV (hallazgo) | `categories.controller.ts`, `category-sync.controller.ts` | Dos rutas funcionalmente similares | Deprecar una ruta |
| SEO-01 | robots.txt | IV | `apps/web/app/robots.ts` | Generado por Next MetadataRoute | Ajustar políticas de parámetros |
| SEO-02 | sitemap.xml | IP | `apps/web/app/sitemap.ts` | Solo home y tags | Incluir productos/categorías/subcategorías |
| SEO-03 | Canonical/metadata por producto | IP | `apps/web/app/productos/[slug]/page.tsx` | Solo title básico | Agregar canonical, description, OG, robots |
| SEO-04 | Canonical/metadata por categoría/subcategoría | NI | `categorias/[slug]/page.tsx`, `subcategorias/[slug]/page.tsx` | Sin `generateMetadata` | Implementar metadata dinámica |
| SEO-05 | Metadata/canonical por tags | IV | `etiquetas/[slug]/page.tsx` | Incluye title/description/canonical/robots/OG | Extender schema JSON-LD |
| SEO-06 | JSON-LD estructurado | NI | Búsqueda en `apps/web/app` (sin JSON-LD) | No implementado | Product/Breadcrumb/Organization/WebSite |
| SEO-07 | Home SEO-friendly SSR | IP | `apps/web/app/page.tsx` | Home client-side, metadata genérica layout | Refactor SSR/híbrido |
| SEO-08 | Slugs amigables | IV | rutas `[slug]`, validaciones CMS slug | URLs semánticas | Gobernanza editorial de slugs |
| SEC-01 | HMAC sync con comparación segura y ventana temporal | IV | `hmac-auth.guard.ts` | Implementado | Nonce/idempotency store |
| SEC-02 | API key admin timing-safe | IV | `admin-api-key.guard.ts` | Implementado | Rotación/auditoría/RBAC |
| SEC-03 | CORS allowlist | IV | `main.ts` | Sin `*`; usa env | Restringir por entorno productivo |
| SEC-04 | Secretos obligatorios en arranque | IP | `cms payload.config.ts`, `api main.ts` | CMS exige secret; API exige en producción | Exigir validación completa en todos los entornos de despliegue |
| SEC-05 | Hardening HTTP (helmet/rate limit) | NI | `main.ts` | No observado | Implementar |
| SEC-06 | Validación de entrada runtime | IP | controllers/DTOs | Manual e incompleta | ValidationPipe global |
| SEC-07 | Protección de datos sensibles en repo | PV | `.env` raíz existe; no leído | No se confirma contenido | Revisar git history/secret scanning en CI |
| DB-01 | Esquema relacional PostgreSQL con Prisma | IV | `apps/api/prisma/schema.prisma` | Entidades y relaciones definidas | Revisar índices compuestos por consultas reales |
| DB-02 | Migraciones Prisma presentes | IV | `apps/api/prisma/migrations/*` | Historial de migraciones versionado | Verificar estado contra BD objetivo |
| DB-03 | Integridad por unique/FK/restrict | IV | `schema.prisma` | Unicidad payloadId/slug; FKs restrict | Evaluar ON DELETE/ON UPDATE por casos |
| DB-04 | Preparación para catálogo escalable | IP | esquema actual | Base suficiente para MVP | Modelar variantes/órdenes/inventario por sede |
| DB-05 | Ownership SAP de campos comerciales | IP | `sync.service.ts`, `Products.ts` | Update sync ignora comerciales; CMS aún los edita | Separar ownership y permisos de edición |
| PERF-01 | Paginación en catálogos por categoría/subcategoría/tag | IV | API services/controllers + web pages | Implementada con meta | Paginar también `/products` |
| PERF-02 | Caching frontend | IP | `product.service.ts` revalidate 60; páginas con no-store | Estrategia inconsistente | Definir política única |
| PERF-03 | Core Web Vitals medidos | NI/PV | No evidencia de medición | No medido | Ejecutar Lighthouse/RUM |
| ECOM-01 | Carrito funcional | NI (placeholder) | `apps/web/app/cart/page.tsx` | UI esqueleto | Implementar carrito real |
| ECOM-02 | Checkout/pagos/órdenes | NI | No rutas/modelos | No existe flujo transaccional | Implementar MVP transaccional |
| ECOM-03 | Integración SAP | NI | No módulos SAP | No implementado | Diseñar contrato y conector |
| QA-01 | Pruebas unitarias API | IP | `*.spec.ts` en API | Existen pruebas puntuales | Medir cobertura y ampliar |
| QA-02 | Pruebas integración/E2E | NI/PV | No evidencia clara | No detectadas en repo | Crear e2e críticos |
| OPS-01 | Dockerización apps | NI | No Dockerfiles en apps | Solo DB en compose | Dockerfiles y compose integral |
| OPS-02 | CI/CD | NI/PV | No workflows observados | No evidencia | Pipeline con quality gates |
| OPS-03 | Monitoreo/backups/TLS | NI/PV | No configs en repo | No evidencia | Implementar stack operativo |
