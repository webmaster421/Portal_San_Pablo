# P0-A — Seguridad HMAC (CMS → NestJS)

**Fecha:** 2026-12-14  
**Modo:** SDD / alcance acotado a seguridad de sincronización  
**Restricción:** sin tocar categorías/productos/frontend/DB/infra; sin exponer secretos.

## 1. Inspección (evidencia)

### Variables/secretos HMAC encontrados
- `apps/cms/src/sync/nestjs-sync.ts`
  - Usa `HMAC_SYNC_SECRET` (`getHmacSecret()`), **sin fallback hardcodeado**.
  - Fail-fast si falta o está vacío: lanza error explícito.
  - También valida `API_URL` (fail-fast).
  - Firma: `HMAC-SHA256(secret, "${timestamp}.${rawBody}")` con headers `x-timestamp` y `x-hmac-signature` (`sha256=<hex>`).
- `apps/api/src/products/sync/hmac-auth.guard.ts`
  - Lee `HMAC_SYNC_SECRET`; rechaza si falta configuración.
  - Valida presencia de headers, ventana de tiempo (±300s), comparación timing-safe.
- `apps/api/src/main.ts`
  - En producción exige `ADMIN_API_KEY` y `HMAC_SYNC_SECRET` antes de iniciar.
- `apps/cms/scripts/sync-initial-categories.mjs`
  - Exige `API_URL` y `HMAC_SYNC_SECRET`; usa mismo formato de firma/headers.
- `apps/cms/scripts/sync-initial-categories.ts`
  - Reutiliza `syncCategoryToNestJS()` (hereda validación fail-fast del módulo de sync).
- `.env.example`:
  - `apps/cms/.env.example` define `HMAC_SYNC_SECRET` y documenta que debe coincidir con API.
  - `apps/api/.env.example` define `HMAC_SYNC_SECRET` y documenta que debe coincidir con CMS.

### Búsqueda de patrones
- Se buscó `HMAC_SYNC_SECRET`, `DEFAULT_SECRET`, `sanpablo-hmac-secret`, `x-hmac-signature`.
- No se encontró secreto HMAC hardcodeado en código fuente (solo referencias de variable y pruebas).

## 2. Diseño (evaluación)

**Estado encontrado:** el control P0-A solicitado ya está implementado en código actual.

- Nombre de variable único: `HMAC_SYNC_SECRET` (consistente CMS/API/scripts/tests). ✅
- Validación obligatoria de existencia: CMS sync + API guard + API startup (prod) + script .mjs. ✅
- Fail-fast cuando falta: sí (throw/error). ✅
- Consistencia CMS/API: mismo nombre, mismo formato de firma y headers. ✅
- Manejo de errores: Unauthorized/throw con mensajes sin exponer secreto. ✅
- Pruebas: existían para firma inválida/timestamp vencido/firma válida; se reforzó caso de configuración ausente y headers faltantes. ✅

**No se cambió** algoritmo ni formato de firma (compatibilidad preservada con `HmacAuthGuard`).

## 3. Implementación realizada

No fue necesario eliminar fallback hardcodeado porque no existe en el código actual. Se realizó mejora mínima dentro de alcance (pruebas):

- `apps/api/src/tags/tags.sync.security.spec.ts`
  - Se agregó restauración de `HMAC_SYNC_SECRET` (`afterEach`).
  - Se agregó test: rechaza cuando falta `HMAC_SYNC_SECRET` (fail-fast seguro).
  - Se agregó test: rechaza cuando faltan encabezados HMAC.

No se modificaron `.env` reales, secretos, DB, frontend, categorías/productos, infraestructura ni archivos fuera de alcance.

## 4. Validación ejecutada

### Pruebas focalizadas
- `npx jest src/tags/tags.sync.security.spec.ts --runInBand --verbose`
  - **PASS** (5 tests). Incluye firma inválida, timestamp vencido, firma válida, secreto ausente, headers faltantes.

### Suite API completa
- `npx jest --runInBand`
  - **6 suites PASS / 1 FAIL (preexistente, no relacionado)**
  - **68 tests PASS / 1 FAIL**
  - Falla: `src/products/products.controller.spec.ts` (`ProductService - findBySubcategory debe exigir subcategoría publicada y categoría activa`)
  - Causa observada: el test espera el filtro antiguo (`category: { active: true }`) pero el servicio actual permite subcategoría huérfana con `OR categoryId null / category.active true` (cambio funcional previo del repo, no tocado en P0-A).

## 5. Compatibilidad de sincronización (estado)

- CMS firma con `HMAC_SYNC_SECRET` + timestamp + body raw JSON string.
- API valida con el mismo esquema (`sha256=` + timing-safe compare + ventana 5 min).
- Endpoints de sync usan `HmacAuthGuard` (productos, categorías, banners, subcategorías, tags según rutas registradas en API).
- Scripts de sync usan el mismo formato.

## 6. Riesgos / pendientes

- **Riesgo operativo (ya existente, no introducido):** si falta `HMAC_SYNC_SECRET` en un entorno, la sync fallará (comportamiento deseado/fail-fast). Requiere coordinación de envs en dev/stage/prod.
- **Pendiente fuera de alcance P0-A:** alinear `products.controller.spec.ts` con la regla actual de subcategorías huérfanas (o redefinir regla) en una fase funcional correspondiente.
- **Pendiente recomendado (futuro):** prueba unitaria directa del módulo `apps/cms/src/sync/nestjs-sync.ts` (requiere setup de test en CMS; no existe script de test).

## 7. Conclusión

P0-A queda **satisfecho en código**: no hay fallback hardcodeado de HMAC y la configuración ausente falla de forma segura en CMS/API. Se añadió cobertura mínima de prueba en API para el caso de secreto ausente/headers faltantes. No se realizaron cambios fuera de alcance.