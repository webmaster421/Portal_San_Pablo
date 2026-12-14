# 05 — Propuesta de optimización y plan técnico (Fase 0)

**Modo:** propuesta sin implementación. Basada en hallazgos de `01`-`04`.

## 1. Objetivos

- Reducir riesgo de seguridad/operación en sync CMS↔API.
- Eliminar duplicación y deuda de mantenimiento (web/api/cms).
- Mejorar rendimiento percibido y consistencia UX sin rediseño.
- Consolidar documentación para decisión y ejecución.

## 2. Propuestas priorizadas

### P0 — Seguridad y confiabilidad (inmediato)

1. **Eliminar fallback de secreto HMAC en CMS**
   - Cambio: `apps/cms/src/sync/nestjs-sync.ts` debe exigir `HMAC_SYNC_SECRET` (fail-fast).
   - Beneficio: evita firma con secreto conocido.
   - Riesgo: medio (requiere env correcto en todos los entornos).

2. **Normalizar URLs de media en CMS (fuente única)**
   - Cambio: helper único para resolver URLs absolutas/relativas (`CMS_PUBLIC_URL` o base configurada).
   - Aplicar en `Products`, `Categories`, `Banners`.
   - Riesgo: medio (datos existentes pueden requerir re-sync).

3. **Endurecer manejo de errores de sync**
   - Cambio: logging estructurado + estado de última sync/error por entidad (mínimo en logs consistentes).
   - Riesgo: bajo.

4. **Higiene de repo/secretos operativos**
   - Cambio (aprobado en fase posterior): ignorar/retirar artefactos locales (`next-dev.log`, `cms-logs.txt`) y revisar `.env` tracked/no tracked.
   - Riesgo: bajo, pero validar que no se borren archivos requeridos por usuario.

### P1 — Mantenibilidad y consistencia

5. **Extraer helpers compartidos Web**
   - `apps/web/lib/image-url.ts` (resolveImageUrl único)
   - `apps/web/lib/catalog-query.ts` (parseo/serialización de params)
   - Reusar `formatCOP`.
   - Riesgo: bajo.

6. **Unificar query parsing en API Products**
   - DTO/query parser común para category/subcategory endpoints.
   - Riesgo: bajo.

7. **Refactor de puntos calientes (sin cambio funcional)**
   - `CatalogWithFilters.tsx`: separar estado URL, UI filtros, grid/paginación.
   - `products.service.ts`: separar builders de where/order/meta.
   - `cms Products collection`: extraer hooks/utilidades.
   - Riesgo: medio por tamaño.

8. **Definir ownership de campos SAP/CMS**
   - Documento + validaciones: precio/inventario/impuesto/peso (SAP) vs contenido editorial.
   - Riesgo: medio (impacto negocio).

### P1 — Frontend (consistencia visual aprobada)

9. **Ejecutar Fase 3.2+ del plan frontend-consistency**
   - Ya aprobado el plan; siguiente etapa: StorefrontLayout (PDP primero).
   - No rediseño; no tocar lógica/API.
   - Riesgo: medio visual.

10. **Corregir mojibake en lote separado**
   - Barrido UTF-8 controlado por archivos.
   - Riesgo: bajo/medio (texto visible).

### P2 — Rendimiento y calidad

11. **Caching/selectivo en Web**
   - Revisar uso de `cache: "no-store"` en páginas de catálogo; usar `revalidate`/tags donde aplique.
   - Añadir `loading.tsx`/skeletons por ruta crítica.
   - Riesgo: medio (stale data).

12. **Optimización de consultas API**
   - Revisar índices según uso real; evitar cargas innecesarias (`include` completo donde no hace falta).
   - Medir endpoints catálogo antes/después.
   - Riesgo: bajo.

13. **Imágenes**
   - Unificar estrategia `next/image` (cuando usar `unoptimized`), tamaños y dominios remotos.
   - Riesgo: bajo.

14. **Tests mínimos**
   - API: categories/subcategories services, guards HMAC/Admin, parsers.
   - Web: smoke de rutas y render de componentes críticos (ProductCard/CatalogWithFilters).
   - CMS: tests de mapeo/sync payload (funciones puras).
   - Riesgo: bajo.

## 3. Quick wins (alto valor / bajo riesgo)

- QW-01: eliminar fallback HMAC CMS.
- QW-02: extraer `resolveImageUrl` único en web.
- QW-03: extraer parser de query catálogo web.
- QW-04: corregir README raíz.
- QW-05: añadir `docs/README.md` índice canónico.
- QW-06: tipar `icon: any` y `req: any` en bordes simples.

## 4. Refactors estructurales (planificados)

- R-01: Contratos de sync compartidos/versionados.
- R-02: Capa de "catalog query" compartida (web+api) o al menos duplicación controlada con tests.
- R-03: Descomposición de `Products` CMS collection y `products.service.ts`.
- R-04: Mecanismo de reconciliación/retry persistente para sync.
- R-05: Paquete `packages/contracts` (solo si se estabiliza API).

## 5. Archivos que podrían eliminarse / revisarse (candidatos, NO borrar ahora)

| Candidato | Tipo | Evidencia | Acción recomendada |
|---|---|---|---|
| `README.md` (raíz, contenido `sa`) | doc | contenido inválido | Reemplazar (no borrar historia) |
| `cms-logs.txt` | artefacto local | log en raíz | Ignorar/eliminar del repo si no es necesario |
| `next-dev.log` | artefacto local | log en raíz | Ignorar/eliminar del repo |
| `dashboard-esqueleto.html` | prototipo | archivo raíz aislado | Mover a `docs/prototypes/` o eliminar si ya no aplica |
| `start-web.cmd` | script local | raíz | Revisar uso real; documentar o retirar |
| `apps/api/src/app.controller.ts`, `apps/api/src/app.service.ts` | código | no usados por `AppModule` | confirmar y retirar si sin uso |
| `backups/categorias-20261113-081108/` | backup histórico | snapshot manual | mover a almacenamiento externo/histórico |
| `docs/auditoria-integral/10-PLAN-MAESTRO-MEJORAS.md` | doc | redundante con plan maestro | consolidar/archivar |

> Nota: "Eliminar" requiere confirmación y validación de referencias/uso. No ejecutar en esta fase.

## 6. Documentación a consolidar

- Crear índice canónico: `docs/README.md`.
- Marcar como snapshots: `docs/auditoria-integral/*`, `docs/seo-fase-0/*`, `docs/plan-maestro/*` (si aplica).
- Definir fuente vigente para: arquitectura (ADRs + architecture), frontend (frontend-consistency), auditoría actual (`auditoria-2026`).

## 7. Orden recomendado de ejecución

1. **Fase A (P0 seguridad/operación):** HMAC fail-fast + normalización URL media + higiene env/logs.
2. **Fase B (P1 fundamentos código):** helpers compartidos web/api + tests de parsers/guards.
3. **Fase C (P1 frontend aprobado):** Fase 3.2 StorefrontLayout (PDP) y siguientes etapas del plan visual.
4. **Fase D (P1/P2 performance/calidad):** cache/imágenes/queries + refactors estructurales.
5. **Fase E (P2 docs):** consolidación documental y limpieza de artefactos.

## 8. Riesgos por tipo de cambio

| Cambio | Riesgo | Mitigación |
|---|---|---|
| Quitar fallback HMAC | Medio | configurar secretos en dev/stage/prod antes del deploy |
| Normalizar URLs media | Medio | re-sync controlada y verificación de imágenes existentes |
| Refactor CatalogWithFilters/páginas | Medio | extraer sin cambiar contrato URL; smoke manual |
| Cambiar cache `no-store` | Medio | validar frescura de catálogo y estrategia de revalidación |
| Limpieza de archivos "no usados" | Medio | búsqueda de referencias + confirmación del usuario |
| Corrección mojibake | Bajo/Medio | lote separado, UTF-8, revisión visual |

## 9. Métricas de éxito (para implementación futura)

- 0 secretos hardcodeados en código.
- 0 duplicaciones de `resolveImageUrl` y parsers de catálogo en web.
- Reducción de LOC en archivos hotspot (>20% en `CatalogWithFilters` / parsers duplicados).
- Cobertura API aumentada en guards + services de catálogo/sync.
- Build/lint/typecheck en verde en web/api/cms.
- Tiempo de respuesta y consultas de catálogo medidos antes/después.