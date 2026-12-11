# Plan Maestro - San Pablo

## 1. Base de referencia (trazabilidad)
- **Auditoría integral (línea base):** `docs/auditoria-integral/00-RESUMEN-EJECUTIVO.md` a `11-MATRIZ-DE-TRAZABILIDAD.md` (2026-12-10).
- **Arquitectura/SDD existente:** `docs/architecture/README.md`, `01-problem-space.md`, `02-requirements.md`, `03-solution-architecture.md`, `04-quality-attributes.md`, `decisions/ADR-P01..P12`.
- **SEO fase 0:** `docs/seo-fase-0/SEO-FASE-0-DIAGNOSTICO.md`, `SEO-FASE-0-PENDIENTES.md`, inventario/mapa CSV.

**Principio:** este plan no reemplaza ADRs aceptados; los consolida, marca su estado real y define las fases para cerrar brechas.

## 2. Estado actual (consolidado)

### 2.1 Lo ya logrado (verificado en código / alineado con SDD)
| Tema | Estado real | Evidencia | Referencia SDD/Auditoría |
|---|---|---|---|
| Monorepo web/api/cms | Implementado | `apps/web`, `apps/api`, `apps/cms`, `pnpm-workspace.yaml` | Arquitectura 01/03; Auditoría 01 |
| API central NestJS + PostgreSQL/Prisma | Implementado | `apps/api/src/*`, `schema.prisma`, migraciones | ADR-01/05/P05-P10; Auditoría 04/05 |
| CMS Payload + SQLite | Implementado | `apps/cms/src/payload.config.ts` | ADR-02; Auditoría 01/04 |
| Sync Payload→NestJS con HMAC | Implementado | `apps/cms/src/sync/nestjs-sync.ts`, `hmac-auth.guard.ts` | ADR-03/06; Auditoría 03/04 |
| Next.js consume API NestJS (catálogo principal) | Implementado mayormente | `apps/web/services/*` usa `NEXT_PUBLIC_API_URL` | ADR-P01/P12; Auditoría 01/02 |
| Soft delete lógico en productos/sync | Implementado (parcial vs diseño) | `products.service.remove` (`visible=false,status=draft`), sync deactivate | ADR-P03/P05; Auditoría 04/05 |
| Protección de escrituras de productos | Implementado (mecanismo distinto al diseño) | `AdminApiKeyGuard` en POST/PATCH/DELETE productos | ADR-P02 (diseño JWT pendiente); Auditoría 03 |
| Categorías/subcategorías/tags/banners sincronizados | Implementado | módulos/servicios/controllers + colecciones CMS | ADR-P05..P12; Auditoría 04/05 |
| SEO técnico base (robots/sitemap/metadata parcial) | Implementado parcial | `robots.ts`, `sitemap.ts`, metadata en producto/tag | SEO Fase 0; Auditoría 02 |

### 2.2 Brechas críticas (pendientes)
| Brecha | Impacto | Prioridad | Referencia |
|---|---|---|---|
| Checkout/pagos/órdenes inexistentes; carrito placeholder | Bloquea operación comercial | P0 | Auditoría 07/10 |
| Validación runtime y hardening API incompletos (ValidationPipe/DTOs runtime, rate limit, Helmet) | Riesgo seguridad/calidad | P1 | Auditoría 03/04/08 |
| SEO incompleto para catálogo (sitemap parcial, canonical/schema/metadata faltantes, home CSR) | Limita crecimiento orgánico | P1 | Auditoría 02/06 |
| Sin outbox/cola persistente de sync (ADR-P04) | Riesgo de drift CMS↔API | P1 | ADR-P04; Auditoría 04/05/09 |
| Sin operación productiva (Dockerfiles apps, CI/CD, backups, monitoreo, TLS) | No apto para producción | P0/P1 | Auditoría 09/10 |
| Integración SAP no implementada; ownership comercial no gobernado E2E | Riesgo de inconsistencia precio/stock | P1 | Auditoría 05/07 |

### 2.3 Contradicciones / duplicidades detectadas (requieren decisión)
| ID | Contradicción / duplicidad | Evidencia | Acción requerida |
|---|---|---|---|
| C-01 | Documentación arquitectura desactualizada vs código real (puertos, Next->Payload, "pendiente") | `docs/architecture/README.md`, `03-solution-architecture.md` vs `apps/web/services/*`, `main.ts` | Actualizar docs SDD en fase documental (aprobada) |
| C-02 | ADR-P02 diseña JWT/RBAC; implementación actual usa `AdminApiKeyGuard` estático | `ADR-P02-auth-write-endpoints.md` vs `admin-api-key.guard.ts` | Decidir: aceptar API key como fase intermedia o implementar JWT/RBAC |
| C-03 | ADR-P03 propone `deletedAt/deletedBy`; esquema actual no los tiene | `ADR-P03` vs `prisma/schema.prisma` | Decidir si se completa diseño o se acepta soft delete mínimo |
| C-04 | ADR-P04 (outbox) aceptado pero no implementado | `ADR-P04` vs `apps/cms/src/sync/nestjs-sync.ts` | Planificar implementación; no asumir resuelto |
| C-05 | Ruta sync categorías duplicada | `categories.controller.ts` (`/categories/sync/categories`) y `category-sync.controller.ts` (`/sync/categories`) | Deprecar una ruta con compatibilidad temporal |
| C-06 | Campos comerciales editables en CMS pero ignorados en update sync API | `Products.ts` vs `sync.service.ts` | Definir ownership SAP/CMS por campo |
| C-07 | Sitemap/SEO nuevo vs migración legacy SEO Fase 0 | `apps/web/app/sitemap.ts` vs `docs/seo-fase-0/*` | Definir estrategia dual: SEO nuevo + migración legacy |

## 3. Objetivos

### 3.1 Objetivos técnicos
- **T1.** Asegurar base segura y validada para producción (authz, validación, hardening, secretos).
- **T2.** Garantizar consistencia de datos CMS↔API (y futuro SAP) con sync observable e idempotente.
- **T3.** Mejorar rendimiento y calidad (SSR/SEO, paginación, caching, pruebas CI).
- **T4.** Habilitar operación reproducible (contenedores, CI/CD, backups, monitoreo, TLS).

### 3.2 Objetivos comerciales
- **C1.** Habilitar venta online punta a punta (carrito, checkout, pago, confirmación de pedido).
- **C2.** Proteger y mejorar posicionamiento orgánico de San Pablo (indexación, rich results, landings).
- **C3.** Reducir riesgo de sobreventa/precio incorrecto preparando integración SAP.
- **C4.** Mejorar confianza y conversión (UX móvil, velocidad, disponibilidad, claridad de compra).

## 4. Fases de desarrollo (SDD)

### Fase 0 - Gobierno y alineación SDD (corta, obligatoria)
**Objetivo:** eliminar ambigüedad antes de codificar.
- Confirmar decisiones abiertas (C-01 a C-07).
- Actualizar trazabilidad SDD (sin cambiar decisiones aprobadas sin acta).
- Definir definición de "listo para producción".
- **Salida:** backlog aprobado, decisiones vigentes, criterios de aceptación.

### Fase 1 - Hardening técnico y seguridad (P1)
**Objetivo:** cerrar riesgos explotables/operativos.
- ValidationPipe + DTOs runtime.
- Rate limiting/Helmet/CORS por entorno.
- Gestión de secretos y limpieza de artefactos debug.
- Normalizar endpoint sync oficial y proteger/eliminar debug.
- **Salida:** API endurecida, errores consistentes, superficie reducida.

### Fase 2 - SEO técnico y performance de catálogo (P1)
**Objetivo:** mejorar indexación y experiencia.
- `metadataBase`, canonical, OG, robots por tipo de página.
- Sitemap completo (productos/categorías/subcategorías).
- JSON-LD (Product/Offer/BreadcrumbList/Organization/WebSite).
- Home SSR/híbrido, caching coherente, paginación de `/products`, endpoint de relacionados.
- **Salida:** rutas comerciales indexables y más rápidas.

### Fase 3 - Operación productiva (P0/P1)
**Objetivo:** poder desplegar y operar con control.
- Dockerfiles apps + compose por entorno.
- CI/CD (lint/test/build/audit).
- Backups PostgreSQL/media + restore test.
- Logs estructurados, métricas, alertas, healthchecks.
- TLS/CDN/WAF (según infraestructura objetivo).
- **Salida:** despliegue reproducible y recuperable.

### Fase 4 - MVP ecommerce transaccional (P0)
**Objetivo:** habilitar venta real.
- Modelo de dominio: carrito, cliente, orden, ítems, pago, envío.
- Carrito persistente, checkout, integración pasarela, confirmación.
- Estados de pedido, manejo de errores de pago, idempotencia.
- **Salida:** compra punta a punta en ambiente de pruebas.

### Fase 5 - Integración SAP y consistencia comercial (P1)
**Objetivo:** operar catálogo/precio/stock con fuente confiable.
- Matriz ownership SAP vs CMS (por campo).
- Conector SAP (ingesta precios/inventario/productos nuevos).
- Cola/outbox/idempotencia por evento + reconciliación + alertas.
- Flujo de publicación: SAP crea/actualiza comercial, CMS completa editorial, publicación controlada.
- **Salida:** sincronización confiable y auditable.

### Fase 6 - Crecimiento SEO y optimización continua (P2)
**Objetivo:** superar posicionamiento actual.
- Landings temáticas (libros católicos, biblias, primera comunión, etc.).
- Contenido editorial/autor/editorial.
- A/B UX, CRO, medición RUM/CWV.
- Migración SEO legacy (redirects 301 por mapa aprobado, no masivo sin validación).
- **Salida:** crecimiento orgánico medible y sostenible.

## 5. Dependencias entre fases

```mermaid
flowchart TD
    F0[Fase 0 Gobierno SDD] --> F1[Fase 1 Hardening API]
    F0 --> F2[Fase 2 SEO tecnico y performance]
    F0 --> F3[Fase 3 Operacion productiva]
    F1 --> F3
    F1 --> F4[Fase 4 MVP ecommerce]
    F2 --> F4
    F3 --> F4
    F0 --> F5[Fase 5 SAP y consistencia]
    F1 --> F5
    F3 --> F5
    F2 --> F6[Fase 6 Crecimiento SEO]
    F4 --> F6
    F5 --> F6
```

### Dependencias críticas
- F4 depende de definición de pasarela, impuestos/envíos y modelo de pedidos.
- F5 depende de contrato SAP (campos, frecuencias, ambientes, identificadores).
- F2/F6 dependen de `NEXT_PUBLIC_SITE_URL` y estrategia de dominio/canonical.
- Migración SEO legacy depende de GSC, inventario legacy y mapa 1:1 aprobado (SEO Fase 0).

## 6. Priorización comercial vs técnica

| Prioridad | Tipo | Ítems |
|---|---|---|
| P0 | Comercial/operativa | MVP transaccional (F4), backups/restore y capacidad mínima de despliegue seguro (F3) |
| P1 | Técnica habilitadora | Hardening API (F1), SEO técnico base (F2), observabilidad/CI/CD (F3), base SAP/ownership (F5) |
| P2 | Comercial de crecimiento | Landings/editorial, CRO, migración legacy masiva controlada (F6) |

## 7. Gobierno y control de cambios
- Todo cambio debe trazarse a: hallazgo de auditoría, ADR o requerimiento de negocio.
- No implementar hallazgos que contradigan un ADR sin ADR de actualización.
- Cada fase requiere: especificación SDD, diseño técnico, implementación, validación, acta de cierre.
- Mantener registro de decisiones pendientes de aprobación (ver `BACKLOG-TECNICO.md` y `ROADMAP-SDD.md`). 
