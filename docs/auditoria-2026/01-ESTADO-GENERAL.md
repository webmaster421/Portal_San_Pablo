# 01 — Estado general (Fase 0, solo lectura)

**Fecha:** 2026-12-14  
**Repositorio:** `C:\dev\SanPablo` (branch `main`)  
**Modo:** auditoría técnica sin cambios de código/configuración/DB/infra.

## 1. Contexto y estado Git (evidencia)

- Branch actual: `main` (`git branch --show-current`).
- Últimos commits: `05a9047 consistencia visual`, `984ff47 avance en la sincronizacion de productos con sap`, `350e5cd creacion de etiquetas y aseguramiento de la data ante fallos`, `dbd69e2 ...`, `d7f7fba ...`.
- **Cambios locales existentes (no modificados por esta auditoría):**
  - Modificados: `apps/api/prisma/schema.prisma`, `apps/api/src/categories/categories.service.ts`, `apps/api/src/categories/dto/sync-category.dto.ts`, `apps/cms/src/collections/Categories.ts`, `apps/cms/src/payload-types.ts`, `apps/web/app/categorias/[slug]/page.tsx`, `apps/web/app/globals.css`, `apps/web/components/ui/index.ts`, `apps/web/types/category.ts`.
  - No rastreados: migración `apps/api/prisma/migrations/20261214120000_add_category_header_image/`, primitives UI (`apps/web/components/ui/{badge,breadcrumbs,button,empty-state,input}.tsx`), `apps/web/lib/cn.ts`, `docs/frontend-consistency/FASE-3.1-IMPLEMENTACION-TOKENS-PRIMITIVES.md`.
- Implicación: cualquier trabajo futuro debe partir de este estado sin descartar/sobrescribir trabajo del usuario.

## 2. Inventario del monorepo

### Estructura real
- Monorepo pnpm + Turborepo (`pnpm-workspace.yaml`, `turbo.json`, `package.json` root).
- Apps: `apps/web` (Next.js 16/React 19/Tailwind 4), `apps/api` (NestJS 11/Prisma/PostgreSQL), `apps/cms` (Payload CMS 3 + Next 16 + SQLite).
- `packages/`: existe pero vacío (sin paquetes compartidos).
- `docs/`: abundante documentación (arquitectura/ADRs, auditoría integral previa, plan maestro, SEO fase 0, frontend-consistency).
- `backups/`: respaldo puntual de categorías (`backups/categorias-20261113-081108/respaldo.md`).
- Artefactos locales en raíz: `.env`, `cms-logs.txt`, `next-dev.log`, `dashboard-esqueleto.html`, `start-web.cmd`, `node_modules/`, `.turbo/`.

### Stack/runtime (evidencia)
- Root: `pnpm@10.34.3`, `turbo ^2.11.7`, `typescript ^7.0.2` (`package.json`).
- Web: Next `^16.4.0`, React `^19.3.0`, Tailwind `^4.3.3`, Swiper `^14.4.0` (`apps/web/package.json`).
- API: Nest `^11`, Prisma `^6`, Jest/ts-jest (`apps/api/package.json`).
- CMS: Payload `^3.90.2`, Next `^16.4.5`, SQLite adapter (`apps/cms/package.json`).
- Docker local: solo PostgreSQL 16 en `5433` (`docker-compose.yml`).

## 3. Estado funcional observado (por código)

### Web (Next.js)
- Rutas: `/`, `/categorias/[slug]`, `/subcategorias/[slug]`, `/etiquetas/[slug]`, `/productos/[slug]`, `/cart`, `robots.ts`, `sitemap.ts`.
- Consume API NestJS vía `apps/web/services/api-client.ts` (`NEXT_PUBLIC_API_URL`).
- Home es tipo dashboard visual con datos reales (banners/categorías/subcategorías/productos) pero con varios elementos no funcionales/placeholders.
- Carrito (`apps/web/app/cart/page.tsx`) es maqueta estática (sin estado real de carrito, sin checkout).
- Catálogo tiene filtros/paginación por query params y componentes compartidos (`CatalogWithFilters`, `ProductCard`).

### API (NestJS)
- Módulos activos: health, backend-check, prisma, products, categories, banners, subcategories, tags (`app.module.ts`).
- Sync HMAC para categorías/subcategorías/productos/banners/tags (controladores/servicios de sync).
- Escritura de productos protegida por `X-Admin-API-Key`; sync protegida por HMAC.
- PostgreSQL como fuente de verdad comercial; Prisma schema incluye Category/Subcategory/Product/Banner/Tag + relaciones.

### CMS (Payload)
- Colecciones: Users, Categories, Subcategories, Media, Products, Banners, Tags (`payload.config.ts`).
- SQLite local (`payload.db`) con `push` desactivado por defecto.
- Hooks `afterChange/afterDelete` sincronizan a NestJS con reintentos (`apps/cms/src/sync/nestjs-sync.ts`).

## 4. Salud técnica (resumen)

### Positivo
- Arquitectura base alineada con objetivo: CMS editorial -> sync HMAC -> API/DB -> Web.
- Validación global y secretos obligatorios en producción en API (`main.ts`).
- Idempotencia por `payloadId` en sincronizaciones (upserts).
- Existen tests en API (7 specs, principalmente sync/tags/banners/health/products controller).

### Hallazgos principales
- **Duplicación alta** en web (parseo de query params y `resolveImageUrl`) y en API (parseo de filtros en controllers de productos).
- **Inconsistencia UI** (ya diagnosticada en `docs/frontend-consistency/*`): múltiples shells/patrones y deuda de mojibake.
- **Algunos endpoints/componentes con comportamiento "placeholder"** (home search/botones, cart).
- **Riesgo operativo local**: CMS SQLite y `PAYLOAD_DB_PUSH` han causado colisiones (índice subcategorías) y desalineación de columnas; requiere flujo manual cuidadoso.
- **Documentación abundante pero fragmentada**: hay overlap entre auditoría integral, plan maestro, frontend-consistency y SEO fase 0.

## 5. Semáforo ejecutivo

| Área | Estado | Nota |
|---|---|---|
| Arquitectura base | 🟡 | Dirección correcta; faltan consolidaciones y boundaries más estrictos |
| Backend/API | 🟡 | Funcional y con controles básicos; hay duplicación y áreas grandes |
| CMS/Sync | 🟡 | Funciona pero sensible a drift SQLite/push y a URLs hardcodeadas localhost |
| Frontend Web | 🟡 | Funcional en catálogo/PDP; inconsistencia visual y partes placeholder |
| Datos/Prisma | 🟢/🟡 | Modelo razonable; faltan decisiones de ownership/campos SAP y algunas validaciones |
| Calidad/Tests | 🟠 | Tests API parciales; no hay tests web/cms ni e2e |
| Docs | 🟠 | Mucha documentación útil, pero con redundancia y riesgo de desactualización |

## 6. Priorización inicial (sin implementar)

1. **P0 Seguridad/operación**: eliminar fallback de secreto HMAC en CMS sync, revisar CORS/rate-limit, sanear artefactos/logs versionables.
2. **P1 Consistencia funcional**: unificar parseos/helpers, definir ownership de campos comerciales (precio/SAP), normalizar flujo CMS SQLite.
3. **P1 UX/Frontend**: ejecutar plan de consistencia visual por etapas (ya definido), sin rediseño.
4. **P2 Calidad**: ampliar tests (API servicios críticos + smoke web), limpiar código muerto/duplicado.
5. **P2 Documentación**: consolidar docs de auditoría/planes en un set canónico.

## 7. Alcance de esta auditoría

Se generaron únicamente los 5 documentos solicitados en `docs/auditoria-2026/`. No se modificó código, config, DB, infra ni documentación existente. 

(Ver detalles en `02` a `05`.)
