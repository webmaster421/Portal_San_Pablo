# 02 — Auditoría de código (Fase 0)

**Modo:** solo lectura. Evidencia basada en inspección estática del repo.

## 1. Hallazgos críticos / altos

### C-01 (ALTO) — Fallback de secreto HMAC hardcodeado en CMS
- **Evidencia:** `apps/cms/src/sync/nestjs-sync.ts` define `DEFAULT_SECRET = "sanpablo-hmac-secret-dev-2026"` y `getSecret()` lo usa si falta `HMAC_SYNC_SECRET`.
- **Impacto:** si se despliega sin secreto, la sync queda firmada con valor conocido; rompe postura de seguridad.
- **Recomendación:** fallar rápido si falta secreto (igual que `PAYLOAD_SECRET` en `apps/cms/src/payload.config.ts`); eliminar fallback.
- **Riesgo de cambio:** bajo/medio (requiere configurar env en todos los entornos).

### C-02 (ALTO) — Normalización de URL de media inconsistente en CMS
- **Evidencia:** `apps/cms/src/collections/Products.ts` guarda `imageUrl` desde objeto `data.image.url` sin prefijar `http://localhost:${PORT}` cuando viene relativa; `Categories.ts` sí normaliza. `Banners.ts` también maneja ambos casos.
- **Impacto:** `imageUrl/galleryImageUrls` pueden quedar relativos/mixtos; dependencias frágiles en frontend.
- **Recomendación:** centralizar `resolveCmsMediaUrl()` en `apps/cms/src/sync/` y reutilizar en Products/Categories/Banners.
- **Riesgo:** medio (puede cambiar datos sincronizados; requiere re-sync controlado).

### C-03 (ALTO) — Duplicación de lógica de parseo/filtros en endpoints de productos
- **Evidencia:** `apps/api/src/products/products.controller.ts` repite el bloque de parseo/validación para `category/:categoryId` y `subcategory/:subcategoryId` (mismo patrón de `parseIntParam`, `parseStringList`, `allowedSorts`).
- **Impacto:** drift funcional, bugs por cambios parciales.
- **Recomendación:** extraer helper/pipe DTO de query (`GetCatalogProductsQueryDto`) y función común.
- **Riesgo:** bajo.

### C-04 (ALTO) — Duplicación en frontend (helpers y parseo)
- **Evidencia:**
  - `resolveImageUrl` duplicado en `apps/web/components/ProductCard.tsx`, `components/catalog/CatalogWithFilters.tsx`, `components/catalog/RecommendedProductsCarousel.tsx`, `app/productos/[slug]/page.tsx`, `app/categorias/[slug]/page.tsx`.
  - Parseo query params duplicado en `app/categorias/[slug]/page.tsx` y `app/subcategorias/[slug]/page.tsx` (`getSingle/parsePositiveInt/parseOptionalNumber/parseList/hasActiveFilters`).
  - `formatCOP` centralizado en `lib/catalog-filters.ts` pero también hay formateos locales (`ProductDetailInfo.tsx`, `cart/page.tsx` placeholder).
- **Impacto:** inconsistencias visuales/funcionales y mayor costo de cambio.
- **Recomendación:** crear `lib/images.ts`, `lib/catalog-query.ts`, reutilizar `formatCOP`.
- **Riesgo:** bajo.

## 2. Hallazgos medios

### C-05 (MEDIO) — Archivos/componentes grandes con múltiples responsabilidades
- **Evidencia (LOC):** `apps/cms/src/collections/Products.ts` (625), `apps/api/src/products/products.service.ts` (491), `apps/web/components/catalog/CatalogWithFilters.tsx` (477), `apps/api/src/products/sync/sync.service.ts` (406), `apps/cms/src/sync/nestjs-sync.ts` (339), `apps/web/app/categorias/[slug]/page.tsx` (358).
- **Impacto:** difícil mantenimiento y pruebas.
- **Recomendación:** dividir por responsabilidad (UI/state/query/render; mapeo sync; validación; builders de Prisma).

### C-06 (MEDIO) — Manejo de errores inconsistente / pérdida de contexto
- **Evidencia:**
  - API `main.ts` usa `catch { req.body = {}; }` para JSON parse (silencioso).
  - CMS hooks capturan y `console.error` sin clasificación/reintento diferido (solo en `requestWithRetry` para HTTP sync).
  - Web `apiFetch` convierte errores en `Error` genérico y algunos callers hacen `catch { notFound()/fallback }` ocultando causa real.
- **Impacto:** debugging difícil; fallos de integración se enmascaran como "no encontrado".
- **Recomendación:** logging estructurado por capa, distinguir 404 vs 5xx/red, preservar contexto.

### C-07 (MEDIO) — Uso de `any`/tipos débiles en puntos sensibles
- **Evidencia:** `apps/api/src/main.ts` (`req: any`), `apps/api/src/products/products.controller.ts` (`Promise<any>`), `apps/api/src/products/sync/hmac-auth.guard.ts` (`request<any>`), `apps/web/app/page.tsx` (`icon: any`).
- **Impacto:** menor seguridad de tipos en bordes críticos (auth/raw body/rutas).
- **Recomendación:** tipar Request con `rawBody`, DTOs/respuestas explícitas.

### C-08 (MEDIO) — UI/funcionalidad placeholder en producción potencial
- **Evidencia:**
  - `apps/web/app/cart/page.tsx`: carrito estático (cantidades/precios hardcodeados, sin estado real).
  - `apps/web/app/page.tsx`: navegación lateral con `console.log`/estado visual, input de búsqueda en header no conectado (`components/layout/header.tsx`).
  - `apps/web/components/layout/header.tsx` contiene texto con mojibake y placeholder de búsqueda sin acción.
- **Impacto:** UX confusa; percepción de producto incompleto.
- **Recomendación:** marcar claramente como "demo" o implementar flujo mínimo real; ocultar acciones no operativas.

### C-09 (MEDIO) — Deuda de encoding/mojibake en código/UI
- **Evidencia:** strings corruptos visibles en varios archivos (ej. `apps/web/app/layout.tsx` metadata, `components/layout/header.tsx`, `app/page.tsx`, `app/productos/[slug]/page.tsx`, `apps/cms/src/collections/*`, `apps/api/src/*` comentarios/mensajes).
- **Impacto:** calidad percibida y riesgo de inconsistencias de texto.
- **Recomendación:** corregir en lote técnico separado (UTF-8), con revisión visual.

### C-10 (MEDIO) — Posible drift de contrato/tipos CMS
- **Evidencia:** `apps/cms/src/payload-types.ts` aparece modificado localmente; además el repo contiene tipos generados manual/previos. (No se validó generación en esta auditoría).
- **Impacto:** tipos desalineados con esquema real de Payload.
- **Recomendación:** regenerar `payload-types` en flujo controlado y validar CI.

## 3. Hallazgos bajos

### C-11 (BAJO) — Código/artefactos probablemente no usados
- **Evidencia:** `apps/api/src/app.controller.ts`, `app.service.ts` existen pero `AppModule` no los usa; `backend-check` parece módulo de prueba técnica.
- **Impacto:** ruido y mantenimiento.
- **Recomendación:** confirmar uso y retirar/mover a módulo de diagnóstico explícito.

### C-12 (BAJO) — Logs temporales/artefactos en raíz
- **Evidencia:** `cms-logs.txt`, `next-dev.log`, `dashboard-esqueleto.html`, `start-web.cmd` en raíz; `.gitignore` solo ignora `node_modules/.next/.env*.local`.
- **Impacto:** ruido en repo, riesgo de filtrar info local.
- **Recomendación:** mover a `tmp/` o ignorar/limpiar (en fase de implementación aprobada).

### C-13 (BAJO) — Validación duplicada (DTO + manual)
- **Evidencia:** `ProductController.create/update` valida manualmente campos además de DTOs/ValidationPipe.
- **Impacto:** redundancia menor.
- **Recomendación:** confiar en DTOs y mantener reglas de negocio en servicio.

## 4. Tests y cobertura (evidencia)

### Tests existentes (API)
- `apps/api/src/banners/banners.service.spec.ts`
- `apps/api/src/health/health.controller.spec.ts`
- `apps/api/src/products/products.controller.spec.ts`
- `apps/api/src/products/sync/sync.controller.spec.ts`
- `apps/api/src/products/sync/sync.service.spec.ts`
- `apps/api/src/tags/tags.service.spec.ts`
- `apps/api/src/tags/tags.sync.security.spec.ts`

### Brechas
- Sin tests para `categories`, `subcategories`, `products.service` (lógica de filtros/paginación), guards admin/HMAC (unit directo), CMS hooks/sync, web (componentes/rutas), e2e.
- No hay scripts de test en web/cms.

## 5. Complejidad / mantenibilidad (observación)

- **Puntos calientes:** sync products/tags/categories en CMS + `products.service.ts` API + `CatalogWithFilters.tsx` web.
- **Patrón repetido:** lógica de catálogo (parseo/orden/filtros) implementada en 3 capas (web page, web component, API controller/service) con contratos similares pero no compartidos.
- **Beneficio rápido:** extraer utilidades puras y DTOs; agregar tests a esas utilidades.

## 6. Recomendaciones priorizadas (código)

1. **P0:** eliminar fallback HMAC en CMS; centralizar y normalizar URLs media.
2. **P1:** extraer helpers compartidos web (`image-url`, `catalog-query`) y query DTO/parser en API.
3. **P1:** separar componentes grandes (`CatalogWithFilters`, páginas categoría/subcategoría/PDP) en piezas de UI/estado.
4. **P2:** tipado estricto en bordes (`rawBody`, responses) y limpieza mojibake.
5. **P2:** ampliar tests de servicios/guards y smoke tests de rutas web.