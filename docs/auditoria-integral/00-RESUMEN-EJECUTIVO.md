# 00 - Resumen ejecutivo

## Alcance y método
- **Tipo:** auditoría técnica documental (solo lectura).
- **Fecha:** 2026-12-10.
- **Base auditada:** monorepo `C:\dev\SanPablo` (git repo, sin cambios realizados por esta auditoría).
- **Método:** inspección de código fuente, configuración, esquemas Prisma/migraciones, docs SDD existentes (`docs/architecture`, `docs/seo-fase-0`) y evidencia de pruebas/configuración en repositorio. No se ejecutaron pruebas en runtime, no se consultaron BD reales, no se desplegó infraestructura.
- **Restricción cumplida:** no se modificaron archivos del producto; solo se crearon documentos de auditoría en `docs/auditoria-integral/`.

## Estado general del proyecto
**Nivel de madurez: Prototipo funcional avanzado / Preproducción temprana.**

El repositorio implementa la base de un ecommerce headless con separación clara de responsabilidades:
- **CMS (Payload 3 + SQLite):** modela catálogo editorial (productos, categorías, subcategorías, banners, tags, media, usuarios) y dispara sincronización a NestJS.
- **API (NestJS 11 + Prisma 6 + PostgreSQL 16):** expone catálogo público y endpoints internos de sincronización HMAC; persiste estado comercial/editorial sincronizado.
- **Web (Next.js 16 + React 19):** consume la API NestJS para home, catálogo por categoría/subcategoría/tag y detalle de producto.

Sin embargo, no hay evidencia de capacidades de comercio transaccional completas (checkout, pagos, órdenes, cuentas cliente), hardening de producción, observabilidad operativa ni empaquetado de despliegue para las apps.

## Fortalezas verificadas
| Fortaleza | Evidencia |
|---|---|
| Arquitectura base separada por dominios/apps | `pnpm-workspace.yaml`, `apps/api`, `apps/cms`, `apps/web`, `turbo.json` |
| Contrato API versionado | Prefijo global `api/v1` en `apps/api/src/main.ts` |
| Sincronización CMS→API con HMAC y ventana temporal | `apps/cms/src/sync/nestjs-sync.ts`, `apps/api/src/products/sync/hmac-auth.guard.ts` (HMAC-SHA256, timestamp ±300s, comparación timing-safe) |
| Protección de endpoints de escritura de productos | `AdminApiKeyGuard` en `apps/api/src/products/products.controller.ts` |
| Validación de secreto obligatorio de Payload | `apps/cms/src/payload.config.ts` falla si falta `PAYLOAD_SECRET` |
| Control de acceso básico en CMS | Colecciones con `read` público selectivo y mutaciones solo autenticadas (`Products`, `Categories`, etc.) |
| Modelo relacional PostgreSQL con unicidad/índices base | `apps/api/prisma/schema.prisma`, migraciones en `apps/api/prisma/migrations/` |
| Upserts idempotentes por `payloadId` en sincronización | Servicios sync API (`products/sync/sync.service.ts`, `categories/categories.service.ts`, etc.) |
| Reconciliación de productos huérfanos con protección anti-masiva | `POST /api/v1/sync/products/reconcile` en `sync.controller.ts`/`sync.service.ts` |
| SEO técnico inicial en web | `apps/web/app/robots.ts`, `sitemap.ts`, `lib/site.ts`, metadata por página de etiqueta/producto |
| Pruebas unitarias puntuales en API | Specs: `products.controller.spec.ts`, `sync.controller.spec.ts`, `sync.service.spec.ts`, `banners.service.spec.ts`, `tags.service.spec.ts`, `tags.sync.security.spec.ts`, `health.controller.spec.ts` |

## Debilidades principales
| Debilidad | Evidencia |
|---|---|
| Home y experiencia principal renderizada en cliente, con fetch en cascada | `apps/web/app/page.tsx` (`"use client"`, múltiples `useEffect`) |
| SEO incompleto para catálogo | `sitemap.ts` solo incluye `/` y etiquetas; páginas categoría/subcategoría sin `generateMetadata`/canonical/schema; producto sin canonical/OG/schema completo |
| Validación de entrada débil en API | DTOs como interfaces (`create-product.dto.ts`), `ValidationPipe` importado pero no aplicado globalmente (`main.ts`), validación manual parcial en controllers |
| Endpoints/debug y superficie pública innecesaria | `GET /api/v1/backend-check` público (`backend-check.controller.ts`) |
| Duplicidad/ambigüedad de rutas sync de categorías | `categories.controller.ts` expone `POST sync/categories` bajo `/categories` y además existe `category-sync.controller.ts` bajo `/sync` |
| Sin hardening HTTP estándar | No Helmet, no rate limiting, no throttling, no policy headers visibles en `main.ts` |
| Sin preparación de despliegue app | No Dockerfiles para apps; solo `docker-compose.yml` para PostgreSQL |
| Ecommerce transaccional ausente | No rutas de checkout/ordenes/pagos; `cart/page.tsx` es esqueleto UI |
| Observabilidad y operación limitadas | Logging básico `Logger`; sin métricas/tracing/alertas/health profundo |
| Riesgo de consistencia editorial-comercial | Campos comerciales existen en producto y son aceptados en contratos; ownership SAP solo parcialmente enforced (se ignoran en update sync de producto) |

## Riesgos principales (priorizados)
1. **P1 - SEO insuficiente para crecimiento orgánico:** sitemap incompleto, metadata/canonical/schema faltantes en rutas clave, home client-side. Impacto: indexación y CTR subóptimos.
2. **P1 - API sin validación/hardening uniforme:** sin ValidationPipe global, sin rate limit/helmet, DTOs no runtime. Impacto: abuso, errores 500, superficie de ataque ampliada.
3. **P1 - Brechas de operación para producción:** sin contenedores de apps, sin CI/CD visible, sin backups/monitoreo definidos. Impacto: despliegue riesgoso y baja recuperabilidad.
4. **P1 - Flujo comercial incompleto:** sin checkout/pagos/órdenes/inventario transaccional. Impacto: no apto para operación ecommerce real.
5. **P2 - Riesgos de consistencia de sincronización:** duplicidad de endpoints sync categorías, sync por hooks sin cola durable/estado de reintento persistente, reconciliación manual. Impacto: drift entre CMS y PostgreSQL.
6. **P2 - Exposición/depuración residual:** endpoint `backend-check` público, logs de debug en repo (`cms-logs.txt`, `next-dev.log`). Impacto: fuga de información operativa.

## Conclusiones
- La base arquitectónica es **buena para MVP técnico** y coherente con SDD/ADR existentes: separación CMS/API/Web y sincronización por contrato.
- La base **no está lista para producción comercial** ni para escalar SEO/operación sin una fase de endurecimiento.
- El mayor valor inmediato está en: cerrar brechas de SEO técnico en rutas de catálogo, endurecer API, definir modelo de despliegue/operación y completar flujo transaccional.
- La integración SAP es **parcialmente preparada** (campo `payloadId`, upserts, ownership comercial en update de sync de producto), pero falta contrato canónico SAP, idempotencia/auditoría robusta y estrategia de publicación/revisión.

## Aspectos no verificables (solo lectura)
- Ejecución real de pruebas (`pnpm test/lint/build`) y resultado actual.
- Estado real de BD PostgreSQL/SQLite y datos existentes.
- Configuración real de secretos/entornos (`.env` no leído por contener secretos).
- Comportamiento en producción (latencia, TLS, WAF, CDN, backups, monitoreo).
- Core Web Vitals reales de usuarios (no hay métricas de campo/lab ejecutadas).
- Integración SAP real (no existe implementación en código). 
