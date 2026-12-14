# 03 — Auditoría de arquitectura (Fase 0)

## 1. Arquitectura observada (real)

### Diagrama lógico (actual)
- **CMS (Payload, SQLite)**: modela catálogo editorial (productos, categorías, subcategorías, banners, tags, media).
- **Sync (CMS hooks -> HTTP HMAC)**: `apps/cms/src/sync/nestjs-sync.ts` firma y envía upserts/deactivaciones a NestJS.
- **API (NestJS + Prisma + PostgreSQL)**: recibe sync, persiste en PostgreSQL y expone lectura pública/operaciones admin.
- **Web (Next.js)**: consume API NestJS (`NEXT_PUBLIC_API_URL`) para catálogo; no consume Payload directamente para datos de negocio.

**Evidencia clave:** `apps/cms/src/payload.config.ts`, `apps/cms/src/sync/nestjs-sync.ts`, `apps/api/src/app.module.ts`, `apps/api/prisma/schema.prisma`, `apps/web/services/api-client.ts`.

## 2. Evaluación por responsabilidad

| Capa | Estado | Observación |
|---|---|---|
| Next.js (presentación/SEO/UX) | 🟡 | Mayormente presentación + consumo API. Hay lógica de parseo/filtros duplicada en páginas/componentes; SEO básico presente (`robots.ts`, `sitemap.ts`, metadata parcial). |
| NestJS (lógica de negocio/API) | 🟡 | Centraliza API y sync. Parte de lógica de negocio está dispersa (parseo en controller y reglas en service). |
| Payload CMS (contenido/admin) | 🟡 | Correcto como backoffice editorial; pero también contiene lógica de integración/sincronización y normalización de media. |
| PostgreSQL + Prisma (persistencia) | 🟢 | Modelo claro para entidades sincronizadas. Prisma único (`PrismaService`). |
| Integraciones externas (PayU/SAP) | 🟠 | PayU no implementado. SAP no integrado; se observan campos/decisiones pendientes (ownership precio/inventario). |

## 3. Fortalezas arquitectónicas

1. **Dirección de dependencia correcta para storefront:** Web -> API (no a CMS directo) en servicios (`apps/web/services/*`).
2. **Sync idempotente por `payloadId`** en entidades principales (upserts en API).
3. **Seguridad base en bordes críticos:** HMAC en sync, API key en escritura productos, ValidationPipe global, Helmet, CORS por lista.
4. **Separación física por apps** (web/api/cms) y DB comercial separada de CMS.

## 4. Problemas / riesgos arquitectónicos

### A-01 (ALTO) — Doble fuente de verdad operacional (CMS SQLite + Postgres) sin reconciliación robusta
- **Evidencia:** CMS usa SQLite (`apps/cms/src/payload.config.ts`), API usa Postgres (`apps/api/prisma/schema.prisma`).
- **Riesgo:** drift entre CMS y API ante fallos de sync, push SQLite, o cambios manuales.
- **Recomendación:** mecanismo de reconciliación/reintento diferido (cola/outbox) o job de resync; monitoreo de fallos de hooks.

### A-02 (ALTO) — Contratos de sync implícitos y duplicados por colección
- **Evidencia:** mapeos manuales en `Categories.ts/Products.ts/Banners.ts/Tags.ts/Subcategories.ts` + `nestjs-sync.ts` + DTOs API.
- **Riesgo:** cambios de esquema rompen sync silenciosamente.
- **Recomendación:** contratos tipados compartidos (paquete interno) o esquemas versionados por endpoint.

### A-03 (MEDIO) — Acoplamiento a entorno local en integración CMS
- **Evidencia:** `http://localhost:${process.env.PORT ?? 3001}` en hooks CMS para normalizar URLs de media; default HMAC secret en sync.
- **Riesgo:** comportamiento incorrecto en staging/prod, URLs inválidas.
- **Recomendación:** derivar URL pública/base desde config/env explícita (`CMS_PUBLIC_URL`) y prohibir fallback de secreto.

### A-04 (MEDIO) — Responsabilidades mezcladas en capa web
- **Evidencia:** páginas server (`categorias/[slug]`, `subcategorias/[slug]`) hacen parsing de query, orquestación de datos, composición UI y reglas de presentación.
- **Riesgo:** baja reutilización y mayor regresión.
- **Recomendación:** extraer "query adapters" y "data loaders" por vista.

### A-05 (MEDIO) — Modelo de propiedad de datos (SAP/editorial) no formalizado en código
- **Evidencia:** `apps/api/src/products/sync/sync.service.ts` ignora `price/inventory/appliesTax/taxValue/weight` en updates (SAP ownership), pero CMS captura/edita algunos campos.
- **Riesgo:** confusión operativa y sobrescrituras inesperadas.
- **Recomendación:** matriz explícita de ownership por campo + validaciones en CMS/API.

### A-06 (MEDIO) — Inconsistencia de naming/semántica
- **Evidencia:** endpoint `/api/v1/categories` devuelve "activas y destacadas para Home" (`categories.service.findAll`), mientras nombre sugiere listado general.
- **Riesgo:** uso incorrecto por clientes futuros.
- **Recomendación:** separar `/categories/featured` o parámetros explícitos.

### A-07 (BAJO) — Ausencia de paquetes compartidos pese a monorepo
- **Evidencia:** `packages/` vacío; tipos/contratos duplicados entre apps.
- **Riesgo:** duplicación y drift.
- **Recomendación:** evaluar `packages/contracts` (DTOs/types mínimos) solo cuando haya estabilidad.

## 5. Dependencias y acoplamiento

- **Acoplamiento sano:** Web depende de API por HTTP; API depende de Prisma/Postgres.
- **Acoplamiento a vigilar:** CMS depende de API por URL+HMAC y de forma de payload exacta.
- **No se observaron dependencias circulares** en inspección estática de módulos principales.
- **Punto frágil:** sync distribuido sin transacción/outbox (consistencia eventual sin mecanismo de reparación).

## 6. Escalabilidad y rendimiento (arquitectura)

- **Lecturas catálogo:** API hace consultas paginadas y filtros en DB (bien) pero hay endpoints con múltiples queries por request (conteo + aggregate + find + distinct tags) — aceptable por ahora.
- **Web:** usa `fetch` con `revalidate` en algunos servicios, pero páginas de catálogo usan `cache: "no-store"` frecuentemente; consistencia alta, cache baja.
- **CMS:** SQLite local es simple para editorial, pero limita concurrencia/operación multi-instancia.

## 7. Seguridad (arquitectura)

- Positivo: HMAC timing-safe, guard admin por API key, CORS explícito, ValidationPipe, Helmet.
- Riesgos: secreto HMAC por defecto en CMS, logs con posibles datos sensibles en archivos locales, ausencia de auth más robusta para operaciones admin futuras (solo API key compartida).
- Recomendación: rotación de secretos, secret manager, auditoría de logs y políticas de retención.

## 8. Recomendaciones arquitectónicas (priorizadas)

1. **P0** Formalizar contrato de sync (schema + versión + tests contractuales).
2. **P0** Eliminar secretos hardcodeados y configurar URL pública CMS por entorno.
3. **P1** Introducir outbox/retry persistente o comando de reconciliación CMS->API.
4. **P1** Definir ownership de campos (CMS vs SAP vs API) y reflejarlo en DTOs/UI.
5. **P2** Separar endpoints de catálogo "featured" vs "public list" con semántica explícita.
6. **P2** Evaluar paquete compartido de contratos cuando se estabilicen endpoints.