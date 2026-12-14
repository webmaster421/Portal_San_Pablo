# P1-A — Diagnóstico y diseño de refactorización (solo lectura)

**Fecha:** 2026-12-14  
**Modo:** SDD / diagnóstico + diseño (sin implementación)  
**Base:** estado Git actual respetado (hay cambios locales preexistentes; no se modificaron).

## 1. Resumen ejecutivo

La plataforma mantiene la arquitectura objetivo (**Web → API → CMS**) y funcionalidad principal de catálogo/sync. La deuda principal es de **duplicación**, **componentes/servicios grandes** y **contratos/helpers no centralizados**. No se detectan señales de rotura arquitectural grave; sí varios puntos de mantenimiento con riesgo de drift.

**Prioridad:** refactors pequeños, sin cambio de comportamiento, con pruebas de caracterización antes de mover lógica.

## 2. Problemas encontrados por aplicación

### Web (`apps/web`) — impacto medio/alto
- **Duplicación de `resolveImageUrl`** (misma responsabilidad, variantes leves): `app/categorias/[slug]/page.tsx:52`, `app/productos/[slug]/page.tsx:13`, `components/catalog/CatalogWithFilters.tsx:32`, `components/catalog/RecommendedProductsCarousel.tsx:15`, `components/ProductCard.tsx:35`.
- **Duplicación de parseo de query params** (`getSingle/parsePositiveInt/parseOptionalNumber/parseList/hasActiveFilters`): `app/categorias/[slug]/page.tsx:18-49` y `app/subcategorias/[slug]/page.tsx:16-47`; parcial en `app/etiquetas/[slug]/page.tsx:10-18`.
- **Páginas con demasiadas responsabilidades** (data fetch + parsing + composición UI + reglas): `app/categorias/[slug]/page.tsx` (358 LOC), `app/productos/[slug]/page.tsx` (263), `app/subcategorias/[slug]/page.tsx` (187).
- **Componente complejo:** `components/catalog/CatalogWithFilters.tsx` (477 LOC) mezcla estado URL, UI de filtros, paginación, grid y navegación.
- **UI placeholder/no conectada:** `app/cart/page.tsx` (carrito estático), `components/layout/header.tsx` (input búsqueda sin acción), home con elementos no operativos.
- **Mojibake/encoding** en textos visibles (deuda previa, no tocar en P1-A).

### API (`apps/api`) — impacto medio/alto
- **Duplicación en controller de productos**: parseo de query (`parseIntParam`, `parseStringList`, `allowedSorts/sort`) repetido en `findByCategory` y `findBySubcategory` (`src/products/products.controller.ts`).
- **Servicio grande:** `src/products/products.service.ts` (491 LOC) concentra catálogo público, filtros, orden, meta, CRUD admin y validaciones.
- **Sync grande:** `src/products/sync/sync.service.ts` (406 LOC) concentra mapping, ownership SAP, upsert/reconcile/deactivate.
- **Validación redundante**: controller valida manualmente campos además de DTO/ValidationPipe.
- **Tipos débiles en bordes**: `any` en request/raw body/controller responses.
- **Deuda de prueba desactualizada:** `products.controller.spec.ts` espera filtro antiguo de subcategoría (sin soporte huérfano) pero el servicio actual permite `categoryId null OR category.active=true` (comportamiento implementado). Ver §7.

### CMS (`apps/cms`) — impacto medio
- **Colecciones grandes**: `collections/Products.ts` (625 LOC) mezcla schema, validaciones, hooks, normalización y sync.
- **Duplicación histórica reducida en P0-B** para media URLs (bien), pero aún queda lógica de resolución de IDs de relación repetida en hooks/mappers.
- **Script TS preexistente con error**: `scripts/sync-initial-categories.ts` falla en `tsc` (identifier/expression expected en tail). Impacta calidad de CI/tipo.
- **Tipos generados locales modificados** (`payload-types.ts` en working tree) con riesgo de drift.

## 3. Duplicaciones comprobadas (evidencia)

| Duplicación | Evidencia | Impacto | Esfuerzo |
|---|---|---:|---:|
| `resolveImageUrl` web (5 copias) | rutas/componentes listados arriba | Alto | Bajo |
| Parseo query catálogo web (2 copias + parcial) | categoría/subcategoría/etiquetas | Alto | Bajo |
| Parseo query catálogo API (2 bloques) | `products.controller.ts` | Medio | Bajo |
| Lógica de filtro/orden/paginación catálogo (similar en API y web) | `products.service.ts` + `catalog-filters.ts` + pages | Medio | Medio |
| Resolución de media en CMS (parcialmente unificada) | `media-url.ts` ya existe; falta consolidar patrones de fetch por ID si se repite | Bajo/Medio | Bajo |

## 4. Archivos demasiado complejos (candidatos a dividir)

| Archivo | LOC aprox. | Problema | División propuesta |
|---|---:|---|---|
| `apps/web/components/catalog/CatalogWithFilters.tsx` | 477 | UI + estado URL + filtros + paginación | `useCatalogFiltersState`, `CatalogFiltersDrawer`, `CatalogGrid`, `CatalogPagination` |
| `apps/api/src/products/products.service.ts` | 491 | consulta pública + filtros + meta + CRUD | `catalog-products.query.ts`, `catalog-products.filters.ts`, mantener service como fachada |
| `apps/api/src/products/sync/sync.service.ts` | 406 | mapping/ownership/upsert/reconcile | `product-sync.mapper.ts`, `product-sync.policy.ts`, service orquestador |
| `apps/cms/src/collections/Products.ts` | 625 | schema + hooks + validaciones | `products/fields.ts`, `products/hooks.ts`, `products/validators.ts` |
| `apps/web/app/categorias/[slug]/page.tsx` | 358 | data+UI+query parsing | `lib/catalog-query.ts`, `CategoryHero`, loader/helper |

## 5. Código candidato a eliminación (solo candidato, no eliminar)

| Candidato | Evidencia | Riesgo | Acción recomendada |
|---|---|---|---|
| `apps/api/src/app.controller.ts` / `app.service.ts` | no existen en estado actual (confirmado) | N/A | nada |
| `dashboard-esqueleto.html` | prototipo raíz aislado | Bajo | mover a docs/prototypes o retirar con confirmación |
| `cms-logs.txt`, `next-dev.log` | artefactos locales raíz | Bajo | ignorar/limpiar fuera de P1 |
| `start-web.cmd` | script raíz sin referencia en docs | Bajo | confirmar uso |
| Placeholders UI no funcionales (búsqueda header/home, carrito estático) | visibles en UI | Medio (producto) | no borrar; reemplazar por flujo real o estado explícito |
| Código comentado/legacy menor | revisar por archivo antes de tocar | Medio | limpiar solo con prueba/confirmación |

**Nota:** no se encontró `console.log` activo en `apps/web/app/page.tsx` por búsqueda rápida; sí hay placeholders/acciones no conectadas.

## 6. Dependencias innecesarias (hipótesis a validar)

| Paquete | App | Señal | Riesgo de retirar | Validación previa |
|---|---|---|---:|---|
| `swiper` | web | dependencia declarada; no confirmada su importación en esta muestra | Medio | buscar imports reales/usos dinámicos |
| `sass` | cms | declarado en devDeps; Payload/Next pueden no requerirlo si no hay `.scss` propios | Medio | buscar `.scss` y config |
| `dotenv` | cms | Next/Payload ya cargan env; puede ser redundante | Bajo/Medio | confirmar scripts/hooks |
| `react-dom` en web | web | requerido por Next/React (no retirar) | Alto | mantener |

> No retirar dependencias en P1-A. Solo validar uso con búsqueda de imports/build.

## 7. Deuda técnica y pruebas

### Prueba fallando (conocida)
- Archivo: `apps/api/src/products/products.controller.spec.ts`
- Caso: `findBySubcategory debe exigir subcategoría publicada y categoría activa`
- **Diagnóstico:** prueba desactualizada respecto al contrato actual del servicio.
  - Servicio actual (`products.service.ts`, `findBySubcategory`) permite subcategorías huérfanas: `OR [{ categoryId: null }, { category: { is: { active: true } } }]`.
  - La prueba espera el contrato anterior (`category: { active: true }` directo).
- **Regresión funcional:** no evidente por este fallo; el cambio parece intencional (alineado con trabajo previo de subcategoría sin categoría).
- **Acción P1 (diseño):** actualizar prueba al contrato vigente y agregar caso explícito para: (a) subcategoría con categoría activa, (b) subcategoría huérfana publicada, (c) subcategoría con categoría inactiva rechazada.

### Otras brechas de pruebas
- Sin tests web (components/rutas/hooks/utils).
- Sin tests CMS (mapeo/sync/helpers).
- API sin cobertura directa para `categories.service`, `subcategories.service`, `products.service` (filtros complejos), `hmac guard` dedicado, `admin-api-key.guard`.
- No hay e2e de flujo CMS→API→Web.

### Errores TS preexistentes (CMS)
- `apps/cms/scripts/sync-initial-categories.ts` (líneas ~111/113): `Identifier expected` / `Expression expected` en `tsc --noEmit`.
- Estado: preexistente (fuera de P0/P1-A). Requiere corrección puntual en fase de calidad.

## 8. Propuesta de estructura objetivo (incremental)

### Web
- `apps/web/lib/media/resolve-image-url.ts` (único helper)
- `apps/web/lib/catalog/query.ts` (parse/serialize/search params)
- `apps/web/lib/catalog/constants.ts` (sorts, defaults, limits)
- `apps/web/components/catalog/` dividir `CatalogWithFilters` en subcomponentes + hook local

### API
- `apps/api/src/products/catalog/catalog-query.dto.ts` (o parser común)
- `apps/api/src/products/catalog/catalog-query.utils.ts`
- `apps/api/src/products/catalog/catalog-products.service.ts` (o helpers internos)
- `apps/api/src/products/sync/product-sync.mapper.ts` / `product-sync.policy.ts`

### CMS
- `apps/cms/src/sync/media-url.ts` (ya existe) mantener como fuente única
- `apps/cms/src/collections/products/*` (fields/hooks/validators) por extracción gradual
- `apps/cms/src/sync/mappers/*` si crece el mapeo

## 9. Plan de refactorización por pequeños cambios (sin cambiar comportamiento)

### PR/etapa 1 (bajo riesgo, alto valor)
1. Crear `resolveImageUrl` web compartido + reemplazo 1:1.
2. Crear `catalog-query` web compartido + reemplazo en categoría/subcategoría/etiquetas.
3. Actualizar test desactualizado de subcategoría huérfana (alinear contrato).

### Etapa 2 (bajo/medio)
4. Extraer parser/DTO común de query en `products.controller.ts`.
5. Extraer utilidades puras de filtros/sort en API (sin cambiar SQL/Prisma resultante).

### Etapa 3 (medio)
6. Dividir `CatalogWithFilters` en contenedor + subcomponentes (sin rediseño).
7. Dividir `products.service.ts` por responsabilidades (lectura catálogo / admin CRUD / meta).

### Etapa 4 (medio)
8. Extraer hooks/validators de `Products.ts` CMS.
9. Añadir tests de helpers/mappers.

**Regla:** cada etapa con build/typecheck/tests del paquete afectado y smoke manual de rutas catálogo/PDP.

## 10. Riesgos y criterios de aceptación

### Riesgos
- Romper parsing de URL/filtros (alto impacto UX, bajo riesgo técnico si hay pruebas).
- Cambiar semántica de catálogo (sort/filtros/paginación) al extraer lógica.
- Tocar contratos de sync por accidente (evitar en P1).
- Confundir código “muerto” con código usado por framework/rutas dinámicas.

### Criterios de aceptación (para implementación futura)
- Sin cambios funcionales en rutas: `/`, `/categorias/[slug]`, `/subcategorias/[slug]`, `/etiquetas/[slug]`, `/productos/[slug]`, `/cart`.
- Sin cambios en contratos API/sync.
- `resolveImageUrl` y parseo de catálogo centralizados (una sola fuente por capa).
- Tests API relevantes en verde, incluyendo caso de subcategoría huérfana.
- `tsc` web/api sin errores; CMS sin errores nuevos.
- Reducción medible de duplicación/LOC en hotspots.

## 11. Priorización (impacto x esfuerzo)

| Prioridad | Item | Impacto | Esfuerzo |
|---|---|---:|---:|
| P1-01 | Unificar `resolveImageUrl` web | Alto | Bajo |
| P1-02 | Unificar parseo query catálogo web | Alto | Bajo |
| P1-03 | Corregir test desactualizado subcategoría huérfana | Medio | Bajo |
| P1-04 | Unificar parseo query en products controller | Medio | Bajo |
| P1-05 | Extraer helpers puros catálogo API | Medio | Medio |
| P1-06 | Dividir `CatalogWithFilters` | Alto | Medio |
| P1-07 | Dividir `products.service.ts` / `sync.service.ts` | Alto | Medio |
| P1-08 | Dividir `collections/Products.ts` CMS | Medio | Medio |
| P1-09 | Limpieza de artefactos/scripts legacy TS CMS | Bajo/Medio | Bajo/Medio |
---

## 12. Implementación realizada (P1-01 / P1-02 / P1-03)

**Fecha:** 2026-12-14  
**Modo:** implementación controlada, bajo riesgo (sin cambios funcionales/contratos)

### Alcance ejecutado
- P1-01: unificación de `resolveImageUrl` en frontend.
- P1-02: unificación de parseo de parámetros de catálogo en páginas principales.
- P1-03: actualización de prueba API obsoleta (subcategoría huérfana) para alinear con contrato actual.

### Archivos creados (helpers)
- `apps/web/lib/image-url.ts` — `resolveImageUrl(imageUrl, cmsBaseUrl?)` compartido (soporta string/objeto `{url}`, null/undefined, URLs absolutas, relativas y base opcional).
- `apps/web/lib/catalog-query.ts` — helpers compartidos: `getSingleSearchParam`, `parsePositiveIntParam`, `parseOptionalNumberParam`, `parseListSearchParam`, `hasActiveCatalogFilters`.

### Archivos modificados
- `apps/web/components/ProductCard.tsx` (usa helper compartido; elimina resolve local)
- `apps/web/components/catalog/CatalogWithFilters.tsx` (usa helper compartido; elimina resolve local)
- `apps/web/components/catalog/RecommendedProductsCarousel.tsx` (usa helper compartido; elimina resolve local)
- `apps/web/app/productos/[slug]/page.tsx` (usa helper compartido; elimina resolve local)
- `apps/web/app/categorias/[slug]/page.tsx` (usa helpers compartidos de imagen + query; elimina parsers/resolve locales)
- `apps/web/app/subcategorias/[slug]/page.tsx` (usa helpers compartidos de query; elimina parsers locales)
- `apps/web/app/etiquetas/[slug]/page.tsx` (usa helpers compartidos de query; elimina parsers locales)
- `apps/api/src/products/products.controller.spec.ts` (actualiza expectativa obsoleta del contrato de subcategoría)

### Duplicaciones eliminadas
- `resolveImageUrl`: 5 implementaciones locales → 1 helper compartido (`apps/web/lib/image-url.ts`).
- Parseo de query catálogo (`getSingle/parsePositiveInt/parseOptionalNumber/parseList/hasActiveFilters`): duplicado en categoría/subcategoría (+ parcial en etiquetas) → 1 helper compartido (`apps/web/lib/catalog-query.ts`).

### P1-03 (contrato confirmado)
- El servicio `apps/api/src/products/products.service.ts` (`findBySubcategory`) permite subcategoría publicada huérfana (`categoryId: null`) o con categoría activa (`category.is.active=true`).
- La prueba anterior esperaba solo `category: { active: true }` (contrato antiguo).
- Se actualizó **solo la expectativa** de la prueba para reflejar el contrato actual (sin cambiar servicio).

### Pruebas/validaciones ejecutadas
- `cd apps/web && npx tsc --noEmit --pretty false` → **OK**.
- `cd apps/api && npx tsc --noEmit --pretty false` → **OK**.
- `cd apps/api && npx jest src/products/products.controller.spec.ts --runInBand --verbose` → **PASS** (1 suite, 21 tests).
- `cd apps/api && npx jest --runInBand` → **PASS** (7 suites, 69 tests).

### Errores preexistentes (no causados por P1)
- CMS `tsc --noEmit` mantiene error preexistente en `apps/cms/scripts/sync-initial-categories.ts` (no tocado).
- Suite API completa: sin fallos tras alinear la prueba obsoleta.

### Riesgos pendientes
- Quedan refactors mayores fuera de alcance (CatalogWithFilters, `products.service.ts`, `sync.service.ts`, `collections/Products.ts`).
- `CatalogWithFilters` aún conserva parseos internos basados en `URLSearchParams` (firma distinta a searchParams de server components); no se unificó para evitar ampliar alcance.
- No se ejecutaron tests E2E/visual manual en navegador; se validó por TS + tests API existentes.

---

## 13. Implementación realizada (P1-04 — Refactor CatalogWithFilters)

**Fecha:** 2026-12-14  
**Modo:** implementación controlada (sin cambios funcionales/visuales)

### Objetivo
Reducir complejidad de `CatalogWithFilters.tsx` separando responsabilidades (URL/estado vs UI), manteniendo comportamiento y contrato.

### Estructura anterior
- `apps/web/components/catalog/CatalogWithFilters.tsx` (~477 LOC): parseo URL, construcción querystring, estado de filtros, handlers, paginación UI, drawer móvil, sidebar desktop, grid de productos, empty state y recomendaciones.

### Estructura nueva
- `apps/web/components/catalog/CatalogWithFilters.tsx` (contenedor/UI composición): renderiza layout, estados y wiring de props.
- `apps/web/components/catalog/useCatalogFilters.ts` (hook cliente): estado URL/sync, parseo de params (`sort/q/minPrice/maxPrice/tags/features/page`), debounce búsqueda, handlers de filtros/paginación/limpieza y `sidebarProps`.
- `apps/web/components/catalog/CatalogPagination.tsx` (UI): paginación aislada (misma lógica/markup).

### Responsabilidades separadas
- **Hook (`useCatalogFilters`)**: integración con `useSearchParams/useRouter/usePathname`, transición (`useTransition`), estado local slider/búsqueda/mobile drawer, construcción de query string.
- **Contenedor (`CatalogWithFilters`)**: composición visual (desktop sidebar, mobile drawer, contador, grid, empty state, recomendaciones).
- **Paginación (`CatalogPagination`)**: cálculo de páginas/ellipsis y navegación.

### Compatibilidad preservada
- Misma interfaz pública de `CatalogWithFiltersProps` (incluye `limit` aunque no se usa internamente, por compatibilidad).
- Mismos params URL y semántica (`sort`, `q`, `minPrice`, `maxPrice`, `tags`, `features`, `page`, reset a página 1 al cambiar filtros).
- Mismo comportamiento de búsqueda con debounce, slider de precio, quick ranges, tags/features, limpiar todo, paginación, drawer móvil.
- Sin cambios visuales ni de contratos de datos.

### Archivos modificados/creados
- Modificado: `apps/web/components/catalog/CatalogWithFilters.tsx`
- Creados: `apps/web/components/catalog/useCatalogFilters.ts`, `apps/web/components/catalog/CatalogPagination.tsx`

### Validación
- `cd apps/web && npx tsc --noEmit --pretty false` → **OK**.
- `cd apps/web && pnpm build` → **Compilación/TypeScript OK** (`Compiled successfully`, `Finished TypeScript`), pero falla en prerender de `/robots.txt` por `NEXT_PUBLIC_SITE_URL` no definida (error preexistente de entorno, no relacionado con el refactor).

### Validación funcional (estática / por inspección)
- Verificado en código: mantiene parseo/serialización de params, debounce (400ms), reset de página al filtrar, omisión de rango completo en URL, paginación con ellipsis, drawer móvil con aplicar/limpiar/cerrar, empty state y carrusel recomendado.
- No se ejecutó validación visual manual en navegador en esta sesión.

### Riesgos pendientes
- Riesgo bajo de regresión en interacciones (debounce/URL replace/scroll) por extracción a hook; mitigado con TS+build compile y preservación literal de lógica.
- Falta smoke visual manual en `/categorias/[slug]` y `/subcategorias/[slug]` (desktop/móvil) con filtros combinados.

---

## 14. P1-05 — Diagnóstico/diseño previo (ProductsService) — SOLO LECTURA

**Fecha:** 2026-12-14  
**Estado:** diseño (sin implementación)

### Archivos inspeccionados
- `apps/api/src/products/products.service.ts` (491 LOC)
- `apps/api/src/products/products.controller.ts`
- `apps/api/src/products/dto/create-product.dto.ts`
- `apps/api/src/products/dto/update-product.dto.ts`
- `apps/api/src/products/products.controller.spec.ts`
- `apps/api/src/products/products.module.ts`
- `apps/api/prisma/schema.prisma` (modelo `Product`, relaciones `Category/Tag/Subcategory`)

### Responsabilidades actuales mezcladas en `ProductService`
1. **Lectura pública de catálogo** (`findAll`, `findOne`, `findBySlug`).
2. **Consulta de catálogo por categoría/subcategoría** con reglas de visibilidad (`findByCategory`, `findBySubcategory`).
3. **Construcción de query Prisma** (paginación, búsqueda, rangos precio, tags/keywords, feature `new`, sort).
4. **Cálculo de metadatos de filtros** (`getCategoryFiltersMeta`: min/max precio + tags disponibles).
5. **CRUD/admin** (`create`, `update`, `remove` soft delete).
6. **Mapeo DTO → Prisma input** (`buildCreateInput`, `buildUpdateInput`).
7. **Traducción de errores Prisma → excepciones Nest** (`handlePrismaError`).

### Problemas concretos identificados

| Hallazgo | Evidencia | Impacto |
|---|---|---|
| Duplicación alta en catálogo por categoría/subcategoría | `findByCategory` y `findBySubcategory` repiten parsing de page/limit, construcción de filtros, sort, skip, consulta count/findMany/meta y armado de respuesta | Alto (drift) |
| Lógica de filtros repetida y dispersable | bloques idénticos para `search`, `min/max price`, `tags/keywords`, `features(new)` | Alto |
| Paginación repetida | cálculo `page/rawLimit/limit/skip/totalPages` duplicado | Medio |
| Metadatos cargan todos los rows para tags | `getCategoryFiltersMeta` usa `findMany` + bucle en memoria para tags/keywords | Medio (perf) |
| Mezcla lectura pública + admin CRUD en un servicio | mismo class/service para catálogo y mutaciones | Medio (mantenibilidad) |
| Tipado Prisma de inputs débil | `Record<string, unknown>` + cast a `ProductCreateInput/UpdateInput` | Medio |
| Posible mismatch de contrato Prisma en `tags` (relación) | `buildCreateInput`/`buildUpdateInput` asignan `tags: data.tags ?? []` (string[]) pero `Product.tags` es relación many-to-many en schema | Alto (riesgo latente) |
| Validación redundante controller/DTO | controller valida campos básicos ya cubiertos por DTO/ValidationPipe | Bajo |
| Manejo de `description=null` especial solo en builder | correcto pero acoplado a Prisma.DbNull dentro de builder monolítico | Bajo |

### Métodos candidatos a extracción (sin cambiar comportamiento)

**A. Utilidades puras (sin Prisma/Nest DI):**
- `normalizeCatalogPagination(query)` → `{ page, limit, skip }`
- `buildCatalogProductWhere(baseWhere, query)` → `Prisma.ProductWhereInput`
- `resolveCatalogSort(sort)` (ya existe privado; mover a util pura)
- `buildCatalogResponse({ products,total,page,limit,meta })`
- `normalizeTagValues(rows)` / `normalizeSearchTerm()` (opcional)

**B. Consultas catálogo (pueden quedar en servicio o helper con Prisma inyectado):**
- `getCatalogPage(where, orderBy, skip, limit)` (count + findMany + meta en paralelo)
- `getCatalogFiltersMeta(baseWhere)` (mantener, pero revisar estrategia)

**C. CRUD/admin (mantener en servicio, simplificar):**
- `buildCreateInput` / `buildUpdateInput` (extraer a mapper puro)
- `handlePrismaError` (extraer a helper compartido de módulo products)

### Estructura modular propuesta (incremental)

Sin crear repositorios genéricos ni capas innecesarias:

```text
apps/api/src/products/
  products.controller.ts
  products.service.ts                # fachada (métodos públicos existentes)
  catalog/
    catalog.types.ts                 # FindByCategoryQuery/Meta/Result (o reexport)
    catalog-query.utils.ts           # paginación/filtros/sort (puros)
    catalog-meta.utils.ts            # normalización de tags/meta (puro)
  mappers/
    product-prisma.mapper.ts         # DTO -> Prisma input (puro)
  errors/
    prisma-product-error.mapper.ts   # Prisma error -> Nest exception
```

**Regla:** `ProductsService` mantiene firmas públicas actuales para no romper controller/tests.

### Decisiones de diseño recomendadas
- No introducir repositorio genérico; Prisma ya es la abstracción de acceso a datos.
- Extraer primero funciones puras (más fáciles de testear, cero riesgo de runtime).
- Mantener `ProductsService` como fachada para compatibilidad.
- No cambiar shape de respuesta ni filtros/orden por defecto.
- Aplazar optimización de `getCategoryFiltersMeta` (evitar `findMany` completo) a una etapa aparte con medición, porque puede cambiar semántica/perf observada.

### Riesgos

| Riesgo | Nivel | Mitigación |
|---|---|---|
| Cambio accidental en filtros/orden/paginación | Alto | extraer sin cambiar lógica + snapshot tests de query builder |
| Cambio en contrato público de respuesta | Alto | mantener firmas y shape exacto |
| Romper caso subcategoría huérfana | Medio | conservar test existente y agregar casos |
| Error al tocar mapeo create/update/tags | Alto | no tocar comportamiento en P1-05; tratar `tags` relación como hallazgo aparte |
| Sobre-abstracción | Medio | solo utilidades puras y mappers pequeños |

### Pruebas necesarias antes/después de implementación (P1-05b)

**Existentes a conservar:**
- `src/products/products.controller.spec.ts` (ya cubre filtros públicos clave y soft delete)

**Agregar (mínimo):**
- Unit tests para `catalog-query.utils.ts` (paginación, search trim, min/max, tags/keywords, feature new, sort default).
- Unit tests para mapper DTO->Prisma (campos opcionales, `description=null => DbNull`).
- Unit test de `handlePrismaError` (P2002/P2025/default).
- Caso de regresión: `findBySubcategory` con `categoryId null` permitido.

### Criterio de salida de P1-05 (diseño)
- Diseño aprobado sin cambios de comportamiento.
- Lista de extracción acotada a utilidades puras + fachada.
- Riesgo de contrato/tags identificado antes de tocar código.

---

## 15. Implementación realizada (P1-05b — Refactor incremental ProductsService)

**Fecha:** 2026-12-14  
**Modo:** implementación controlada (sin cambios de contrato/comportamiento)

### Objetivo
Extraer responsabilidades de `ProductsService` a utilidades pequeñas, manteniendo `ProductsService` como fachada pública.

### Fachada pública (firmas preservadas)
`ProductsService` mantiene los métodos y firmas públicas existentes:
- `findAll()`
- `findOne(id: number)`
- `findBySlug(slug: string)`
- `findByCategory(categoryId: number, query?: FindByCategoryQuery)`
- `findBySubcategory(subcategoryId: number, query?: FindByCategoryQuery)`
- `create(data: CreateProductDto)`
- `update(id: number, data: UpdateProductDto)`
- `remove(id: number)`

También se mantienen exportados los tipos públicos usados por el controller (`CategoryProductSort`, `FindByCategoryQuery`, `CategoryProductsMeta`, `PaginatedCategoryProducts`).

### Responsabilidades extraídas

| Archivo nuevo | Responsabilidad |
|---|---|
| `apps/api/src/products/catalog/catalog-query.utils.ts` | Normalización de paginación (`page/limit/skip`), construcción de `where` de catálogo (search/price/tags-keywords/features), resolución de sort |
| `apps/api/src/products/catalog/catalog-meta.utils.ts` | Normalización de metadatos de catálogo (price bounds + tags/keywords únicos/ordenados) |
| `apps/api/src/products/mappers/product-prisma.mapper.ts` | Mapeo DTO→Prisma para create/update (preserva opcionales y `description=null => Prisma.DbNull`) |
| `apps/api/src/products/errors/prisma-product-error.mapper.ts` | Traducción de errores Prisma (`P2002`, `P2025`, default) con mismos mensajes de negocio |

### Archivos modificados
- `apps/api/src/products/products.service.ts` (refactor interno como fachada; delega a utilidades)

### Archivos de prueba nuevos
- `apps/api/src/products/catalog/catalog-query.utils.spec.ts`
- `apps/api/src/products/catalog/catalog-meta.utils.spec.ts`
- `apps/api/src/products/mappers/product-prisma.mapper.spec.ts`
- `apps/api/src/products/errors/prisma-product-error.mapper.spec.ts`

### Regresiones/contratos conservados
- Subcategorías huérfanas permitidas (`categoryId: null`) y categorías asociadas deben estar activas (se preservó en `findBySubcategory`).
- Filtros, paginación, sort y metadatos de `findByCategory`/`findBySubcategory` preservados.
- `description = null` sigue mapeándose a `Prisma.DbNull` en create/update.
- No se cambió la relación M:N de tags ni la sincronización CMS→API.

### Validación ejecutada
- `npx jest src/products/catalog/catalog-query.utils.spec.ts src/products/catalog/catalog-meta.utils.spec.ts src/products/mappers/product-prisma.mapper.spec.ts src/products/errors/prisma-product-error.mapper.spec.ts src/products/products.controller.spec.ts --runInBand` → **PASS** (5 suites, 16 tests en ese subset; incluye products.controller.spec.ts).
- `npx jest --runInBand` (API completa) → **PASS** (11 suites, 85 tests).
- `npx tsc --noEmit --pretty false` (API) → **OK**.

### Problemas preexistentes / pendientes (no introducidos)
- Discrepancia latente de modelo: `Product.tags` es relación M:N en Prisma pero create/update reciben/persisten `tags` como arreglo string en el flujo actual; no se corrigió por restricción de alcance.
- Errores TS preexistentes en CMS (`apps/cms/scripts/sync-initial-categories.ts`) siguen fuera de alcance.
- Optimización de metadatos (evitar `findMany` completo para tags/keywords) queda pendiente para fase separada con medición.

---

## 16. P1-06 — Diagnóstico y diseño de refactor de SyncService (solo lectura)

**Fecha:** 2026-12-14  
**Modo:** diagnóstico/diseño (sin cambios de código)  
**Archivo principal:** pps/api/src/products/sync/sync.service.ts

### Archivos inspeccionados
- pps/api/src/products/sync/sync.service.ts
- pps/api/src/products/sync/sync.controller.ts
- pps/api/src/products/sync/hmac-auth.guard.ts
- pps/api/src/products/sync/sync.service.spec.ts
- pps/api/src/products/sync/sync.controller.spec.ts
- pps/api/src/products/dto/sync-product.dto.ts
- pps/api/src/products/dto/reconcile-products.dto.ts
- pps/api/src/products/products.module.ts
- pps/api/prisma/schema.prisma (relaciones Product/Category/Subcategory/Tag)
- pps/cms/src/sync/nestjs-sync.ts (emisor HMAC + mapeo payload)
- pps/cms/src/collections/Products.ts (hooks fterChange/fterDelete)

### 1) Hallazgos priorizados

| Prioridad | Hallazgo | Evidencia | Riesgo |
|---|---|---|---|
| Alta | upsertProduct concentra demasiadas responsabilidades (resolución de relaciones, normalización, política SAP, mapeo Prisma, retry P2002, logging, traducción de errores). | sync.service.ts (~300+ líneas en un método). | Alta fricción para cambios seguros; regresiones en sync. |
| Alta | Contrato de entrada duplicado: SyncProductInput (interface interna) vs SyncProductInputDto (class-validator). | sync.service.ts + dto/sync-product.dto.ts. | Deriva de campos/tipos (ya visible: DTO acepta campos que service ignora por policy). |
| Alta | Tipado forzado con s any en relaciones 	ags (set/connect) dentro de ProductUnchecked*Input. | sync.service.ts update/create/tagConnect. | Oculta incompatibilidades de tipo; dificulta refactors seguros. |
| Media | Inconsistencia de manejo de referencias faltantes: category/subcategory faltante => NotFoundException; tags faltantes => warning y sync parcial de asignaciones disponibles. | Resolución en upsertProduct. | Comportamiento asimétrico difícil de razonar; posible desincronización silenciosa de tags. |
| Media | Validación defensiva duplicada en controller y DTO (campos obligatorios / payloadIds). | sync.controller.ts valida manualmente además de DTO. | No es bug, pero aumenta superficie de mantenimiento; debe mantenerse por compatibilidad. |
| Media | Reconcile: regla de snapshot/entrada en controller y regla de umbral/ejecución en service. La consulta usa payloadId: { not: undefined } (ambiguo, aunque payloadId es no-nulo). | sync.controller.ts + econcileProducts(). | Lectura confusa; bajo riesgo funcional actual. |
| Media | Cobertura de tests incompleta: no hay tests de deactivateProduct en sync.service.spec.ts; sync.controller.spec.ts no cubre reconcile ni deactivate; no hay tests de guard. | specs existentes. | Regresiones no detectadas en rutas administrativas sensibles. |
| Baja | mapPayloadProductToSync (CMS) envía 	ags (strings/objetos normalizados) y 	agPayloadIds; API prioriza 	agPayloadIds y tiene fallback por nombres/slugs. | 
estjs-sync.ts + sync.service.ts. | Ruido de contrato legado; riesgo solo si se elimina fallback sin coordinar. |
| Baja | Logging con emojis/mojibake en algunos mensajes (deuda cosmética). | service/controller. | No funcional; ruido. |

### 2) Responsabilidades que conviene separar

1. **Resolución de relaciones CMS→DB** (category/subcategory/tags): consultas Prisma + normalización de IDs + política ante faltantes.
2. **Normalización de payload sync**: gallery URLs, defaults locales de campos editoriales, deduplicación.
3. **Política de ownership SAP (Fase 1)**: decisión de qué campos se aceptan/ignoran y defaults solo en create.
4. **Construcción de input Prisma** (create/update) para upsert.
5. **Ejecución de upsert + retry controlado P2002(payloadId)**.
6. **Traducción/log de errores Prisma/negocio**.
7. **Reconciliación**: cálculo de huérfanos, umbral de seguridad, dry-run/confirmación, updateMany.
8. **Desactivación lógica** (producto) como operación simple separada.

### 3) Archivos candidatos (diseño, sin implementar aún)

| Archivo candidato | Rol propuesto | Nota |
|---|---|---|
| pps/api/src/products/sync/sync.service.ts | Fachada pública (mantener). | Conserva firmas usadas por SyncController. |
| pps/api/src/products/sync/sync-relations.resolver.ts | Resolver category/subcategory/tags a IDs Prisma. | Extrae consultas y warnings/not-found. |
| pps/api/src/products/sync/sync-product.mapper.ts | Normaliza gallery + construye create/update Prisma. | Debe preservar regla SAP y galleryImageUrls solo si viene definido. |
| pps/api/src/products/sync/sync-prisma-error.mapper.ts | Mapeo de P2002/P2025/otros a excepciones Nest. | Alinear patrón con products (sin cambiar mensajes críticos). |
| pps/api/src/products/sync/sync-reconcile.utils.ts | Cálculo puro de ratio/umbral/bloqueo (opcional). | Solo si se mantiene semántica exacta. |
| pps/api/src/products/sync/sync.service.spec.ts | Ampliar cobertura existente. | Agregar deactivate + casos de relaciones faltantes. |
| pps/api/src/products/sync/sync.controller.spec.ts | Ampliar cobertura endpoint. | Reconcile/deactivate/validaciones. |

No crear capas genéricas ni repositorios nuevos.

### 4) Diseño incremental propuesto (pasos pequeños)

**P1-06a (extracción pura, bajo riesgo)**
- Extraer normalización de galleryImageUrls y construcción de updateData/createData a mapper puro.
- Extraer resolución de relaciones a funciones/métodos privados con misma semántica (category/subcategory throw; tags warn+partial).
- Mantener upsertProduct como orquestador con mismo flujo/logs clave.

**P1-06b (errores/retry)**
- Extraer helper de clasificación de P2002 (payloadId retry-once vs conflicto).
- Preservar mensajes y tipos de excepción (ConflictException/NotFoundException).

**P1-06c (reconcile)**
- Extraer cálculo de umbral/shape de respuesta (puro) sin cambiar reglas (>=10 o ratio >=0.2, confirmación, dry-run).
- Mantener validaciones de snapshot/entrada en controller.

**P1-06d (tests)**
- Añadir tests unitarios para mapper/resolver/error helper y casos faltantes de service/controller.

### 5) Riesgos de compatibilidad

- **Contrato HTTP**: POST /sync/products, PATCH /sync/products/:payloadId/deactivate, POST /sync/products/reconcile deben conservar request/response.
- **Idempotencia**: upsert por payloadId y retry único solo para P2002 payloadId (no ampliar).
- **Ownership SAP**: update nunca debe persistir price/inventory/appliesTax/taxValue/weight; create mantiene defaults provisionales.
- **Tags**: hoy se aceptan 	agPayloadIds y fallback por 	ags (nombres/slugs). Eliminar fallback rompería compatibilidad.
- **Reconcile**: no cambiar umbrales, bloqueo por confirmación masiva, ni semántica dry-run.
- **CMS**: no tocar hooks/emisor HMAC; dependen del contrato actual.

### 6) Pruebas necesarias (antes/después de implementar)

- Service: upsert idempotente, create defaults SAP, update ignora SAP, gallery provided vs undefined, category missing (NotFound), subcategory missing (NotFound), tags missing parciales (warn + asignaciones disponibles), tags por nombre/slug fallback, P2002 payloadId retry once, P2002 otros targets no retry, error no-P2002.
- Service reconcile: dry-run, sin huérfanos, bloqueo por umbral count/ratio, confirmación masiva, ejecución updateMany, lista vacía (comportamiento actual).
- Service deactivate: éxito y not found.
- Controller: validación campos obligatorios, respuesta upsert/deactivate, reconcile validaciones (expectedSourceCount, allowEmpty, snapshot age/future/invalid), passthrough flags.
- Regresión: sync.controller.spec.ts, sync.service.spec.ts, suite API + 	sc.

### 7) Elementos que deben permanecer sin cambios

- Endpoints/rutas, guards HMAC, formato de firma/headers.
- DTOs y campos aceptados (incluyendo compatibilidad SAP/tags legacy).
- Schema Prisma/migraciones/DB.
- Política ownership SAP Fase 1.
- Semántica reconcile (dry-run, umbral, confirmación masiva, no borrado físico).
- Hooks/emisor CMS (
estjs-sync.ts, Products.ts).
- Comportamiento ante referencias faltantes (salvo decisión explícita posterior).

### Recomendación
Proceder solo con **P1-06a** (extracción pura de normalización/mapeo/resolución) + tests, en un PR/cambio pequeño, y validar suite API antes de P1-06b.
### 8) Implementación realizada (P1-06a — extracción incremental)

**Fecha:** 2026-12-14  
**Alcance:** solo P1-06a (mapper + resolver). No se implementó P1-06b/P1-06c/P1-06d.

#### Archivos modificados / nuevos
- Modificado: pps/api/src/products/sync/sync.service.ts (fachada/orquestador; delega resolución y mapeo; retry/reconcile/deactivate intactos).
- Nuevo: pps/api/src/products/sync/sync-product.mapper.ts (normalización gallery + build create/update Prisma + defensa SAP).
- Nuevo: pps/api/src/products/sync/sync-relations.resolver.ts (resolución category/subcategory/tags con misma semántica).
- Nuevos tests: pps/api/src/products/sync/sync-product.mapper.spec.ts, pps/api/src/products/sync/sync-relations.resolver.spec.ts.

#### Qué se extrajo
- **Mapper:** 
ormalizeSyncGalleryImageUrls, uildSyncProductCreateData, uildSyncProductUpdateData.
  - Preserva gallery solo cuando galleryImageUrls viene definido en update.
  - Preserva description null/undefined => Prisma.DbNull.
  - Preserva defaults SAP solo en create; update no contiene campos SAP (incluye delete defensivo).
- **Resolver:** esolveSyncCategoryId, esolveSyncSubcategoryConnect, esolveSyncTagConnect.
  - Category/subcategory inexistente => NotFoundException (mismo comportamiento).
  - Tags faltantes por 	agPayloadIds => warning + sincronización parcial.
  - Fallback legacy por 	ags nombre/slug cuando no llegan 	agPayloadIds (incluye caso 	agPayloadIds: [], comportamiento actual).
  - No se agregaron validaciones nuevas.

#### Contratos preservados
- Sin cambios en DTOs, endpoints, HMAC, Prisma schema/migraciones/DB, CMS hooks/emisor.
- SyncService conserva firmas/métodos públicos (upsertProduct, deactivateProduct, econcileProducts).
- Retry P2002 payloadId (1 reintento) intacto. Reconcile intacto.

#### Validación
- 
px jest src/products/sync/sync-product.mapper.spec.ts src/products/sync/sync-relations.resolver.spec.ts src/products/sync/sync.service.spec.ts src/products/sync/sync.controller.spec.ts --runInBand → **PASS** (4 suites, 36 tests).
- 
px tsc --noEmit --pretty false (API) → **OK**.
- 
px jest --runInBand (API completa) → **PASS** (13 suites, 96 tests).

#### Riesgos / pendientes
- Pendiente P1-06b: extraer clasificación/mapeo de errores P2002 (sin cambiar mensajes/semántica).
- Pendiente P1-06c: extraer util puro de reconcile (umbrales/dry-run) + pruebas específicas.
- Pendiente P1-06d: ampliar cobertura (deactivateProduct service, reconcile controller, guard HMAC, casos de error no-P2002).
- Deuda latente (no tocar ahora): s any en relaciones tags por tipado Prisma relation/uncheck; ambigüedad payloadId: { not: undefined } en reconcile; fallback legacy tags convive con 	agPayloadIds.
### 9) Implementación realizada (P1-06b — clasificación/mapper de error P2002)

**Fecha:** 2026-12-14  
**Alcance:** solo P1-06b. No se implementó P1-06c/P1-06d.

#### Decisión de alcance (seguridad de comportamiento)
- Se extrajo la **clasificación del error P2002**, la **identificación del target** y la **traducción a ConflictException**.
- **No se extrajo el loop de retry** fuera de SyncService: el retry permanece en el orquestador para mantener clara y local la regla “solo P2002 con target payloadId, máximo 1 reintento, mismo upsert args, sin tocar SAP/datos”.
- Esto cumple la restricción: no se introdujo nuevo mecanismo de retry ni se cambió el flujo.

#### Archivos modificados / nuevos
- Modificado: pps/api/src/products/sync/sync.service.ts (usa helper de clasificación/mapper; loop de retry intacto).
- Nuevo: pps/api/src/products/sync/sync-prisma-error.mapper.ts (getPrismaP2002Targets, isPrismaP2002PayloadIdConflict, uildSyncP2002ConflictException).
- Nuevo test: pps/api/src/products/sync/sync-prisma-error.mapper.spec.ts.

#### Reglas preservadas
- Retry solo para P2002 con target payloadId.
- Máximo 1 reintento (2 intentos totales).
- Otros targets P2002 => ConflictException sin retry.
- Segundo intento fallido => propaga error controlado (sin tercer intento).
- No cambia payload, mapeo, SAP policy, reconcile ni deactivate.

#### Validación
- 
px tsc --noEmit --pretty false (API): **OK**.
- 
px jest src/products/sync/sync-prisma-error.mapper.spec.ts src/products/sync/sync.service.spec.ts src/products/sync/sync.controller.spec.ts --runInBand → **PASS** (3 suites, 30 tests).
- 
px jest --runInBand (API completa) → **PASS** (14 suites, 101 tests).

#### Riesgos / pendientes
- P1-06c pendiente: extracción pura de cálculo/response de reconcile (sin cambiar umbrales/semántica).
- P1-06d pendiente: ampliar cobertura (deactivateProduct service, reconcile controller, guard HMAC, errores no-P2002 en upsert path).
- Mantener mensajes/logs de sync como contrato operativo (monitoring/soporte).
### 10) Implementación realizada (P1-06c — reglas puras de reconcile)

**Fecha:** 2026-12-14  
**Alcance:** solo P1-06c.

#### Archivos modificados / nuevos
- Modificado: pps/api/src/products/sync/sync.service.ts (econcileProducts usa utilidades puras; conserva consultas Prisma, updateMany, logs y orquestación).
- Nuevo: pps/api/src/products/sync/sync-reconcile.utils.ts (constantes/decisión/construcción de resultados).
- Nuevo test: pps/api/src/products/sync/sync-reconcile.utils.spec.ts.

#### Qué se extrajo (puro)
- 
ormalizeReconcilePayloadIds (dedupe).
- computeReconcileDecision (ratio + equiresMassConfirmation).
- Builders de resultado: uildBlockedReconcileResult, uildDryRunReconcileResult, uildNoOrphansReconcileResult, uildAppliedReconcileResult.
- Constantes explícitas: RECONCILE_MASS_THRESHOLD_COUNT=10, RECONCILE_MASS_THRESHOLD_RATIO=0.2.

#### Qué quedó en SyncService (efectos/operación)
- Consultas Prisma (count, indMany), updateMany, control de flujo, logs y timestamps/semántica operativa.

#### Reglas preservadas
- Umbral absoluto 10 / relativo 0.2.
- Bloqueo cuando requiere confirmación masiva y no viene confirmada.
- Dry-run no modifica datos.
- Confirmación explícita para ejecución masiva.
- Sin borrado físico; desactivación lógica (isible=false, status=draft).
- Misma forma de respuesta y filtros (payloadId notIn, isible true OR status != draft).

#### Validación
- 
px tsc --noEmit --pretty false (API): **OK**.
- 
px jest src/products/sync/sync-reconcile.utils.spec.ts src/products/sync/sync.service.spec.ts src/products/sync/sync.controller.spec.ts --runInBand → **PASS** (3 suites, 33 tests).
- 
px jest --runInBand (API completa) → **PASS** (15 suites, 109 tests).

#### Riesgos / pendientes
- P1-06d pendiente: ampliar cobertura (deactivateProduct service, reconcile controller endpoint/validaciones, guard HMAC ya cubierto en otro spec aparte, errores no-P2002 en upsert path).
- Deuda latente: payloadId: { not: undefined } en count de reconcile (semántica ambigua pero funcional dado schema no-null).
### 11) Implementación realizada (P1-06d — cobertura de pruebas de sincronización)

**Fecha:** 2026-12-14  
**Alcance:** solo pruebas (sin cambios de código productivo).

#### Archivos de prueba modificados
- pps/api/src/products/sync/sync.service.spec.ts
- pps/api/src/products/sync/sync.controller.spec.ts

(No se modificaron DTOs, contratos HTTP, HMAC/guards, Prisma, CMS, frontend ni reglas de negocio.)

#### Cobertura agregada

**Service (sync.service.spec.ts)**
- deactivateProduct: producto existente (actualiza isible=false, status=draft, sin borrado físico) y producto inexistente (NotFoundException, sin update).
- Wiring de relaciones (regresión): categoría inexistente, subcategoría faltante, fallback legacy tags por nombre/slug cuando no llegan 	agPayloadIds, gallery no definida no incluida en update (create recibe []).
- Se ajustó el mock de Prisma del spec para incluir product.findUnique y product.update (solo setup de prueba).

**Controller (sync.controller.spec.ts)**
- deactivateProduct: respuesta actual (deactivated, payloadId, 	imestamp) y rechazo de payloadId inválido.
- econcileProducts validaciones faltantes: snapshot faltante/inválido, snapshot en futuro, lista vacía con llowEmpty=true pero sin confirmMassDeactivation.

**Ya cubierto previamente (sin duplicar):**
- Upsert idempotente/tags/P2002 retry/reconcile service (P1-06/P1-06a/b/c).
- Mapper SAP/gallery/create-update y resolver tags/categoría/subcategoría.
- Reconcile utils umbrales/bloqueo/dry-run/builders.
- Validaciones reconcile controller (HMAC guard ausencia, lista vacía default, IDs inválidos, expectedSourceCount, snapshot expirado, dryRun passthrough).

#### Validación
- 
px jest src/products/sync --runInBand → **PASS** (6 suites, 60 tests).
- 
px tsc --noEmit --pretty false (API) → **OK**.
- 
px jest --runInBand (API completa) → **PASS** (15 suites, 120 tests).

#### Pendientes / riesgos (no bloqueantes de P1-06)
- No hay tests de integración HTTP/e2e con guard HMAC real + rawBody (unit specs cubren guard por separado y controller por delegación).
- payloadId: { not: undefined } en reconcile count sigue siendo deuda semántica menor (sin cambio funcional observado).
- Fallback legacy de tags por nombre/slug se mantiene por compatibilidad (riesgo de ambigüedad si nombres duplicados; no cambiado).
- Mensajes/logs con mojibake histórico en sync (cosmético, no tocar en fase de refactor).