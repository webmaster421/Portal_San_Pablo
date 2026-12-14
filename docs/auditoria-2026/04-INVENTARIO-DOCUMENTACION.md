# 04 — Inventario y clasificación de documentación Markdown (Fase 0)

**Modo:** solo lectura (no se eliminó/movió/modificó ningún `.md` existente).

## 1. Resumen

- Total archivos `.md` inventariados (excluyendo `node_modules/.next/.turbo`): **43**.
- Ubicaciones: `.opencode/skills` (4), `apps/api` (1), `backups` (1), `docs/` (36), raíz (1).

## 2. Clasificación

| Ruta | Tamaño (bytes) | Clasificación | Motivo / acción recomendada |
|---|---:|---|---|
| `README.md` | 5 | **OBSOLETO** | Contenido inválido (`sa`). Reemplazar por README real (setup, env, run, arquitectura). |
| `apps/api/README.md` | 2085 | **REVISAR** | Útil si está vigente; validar contra scripts/env reales y mover parte común al README raíz. |
| `backups/categorias-20261113-081108/respaldo.md` | 1553 | **REVISAR** | Respaldo histórico puntual; conservar fuera de docs activos o etiquetar como histórico. |
| `.opencode/skills/nestjs-expert/SKILL.md` | 11767 | **ESENCIAL (operación agente)** | Skill local usada por flujo de trabajo; mantener. |
| `.opencode/skills/nextjs-expert/SKILL.md` | 8821 | **ESENCIAL (operación agente)** | Skill local; mantener. |
| `.opencode/skills/postgresql-expert/SKILL.md` | 8727 | **ESENCIAL (operación agente)** | Skill local; mantener. |
| `.opencode/skills/secure-code-guardian/SKILL.md` | 10786 | **ESENCIAL (operación agente)** | Skill local; mantener. |

### Arquitectura (`docs/architecture/`) — base canónica
| Ruta | Bytes | Clasificación | Motivo |
|---|---:|---|---|
| `docs/architecture/README.md` | 4719 | **ESENCIAL** | Índice de arquitectura. |
| `docs/architecture/01-problem-space.md` | 2662 | **ESENCIAL** | Contexto del problema. |
| `docs/architecture/02-requirements.md` | 4107 | **ESENCIAL** | Requisitos. |
| `docs/architecture/03-solution-architecture.md` | 7317 | **ESENCIAL** | Arquitectura objetivo. |
| `docs/architecture/04-quality-attributes.md` | 2933 | **ESENCIAL** | Atributos de calidad. |
| `docs/architecture/diagrams/README.md` | 1313 | **REVISAR** | Útil si diagramas están actualizados; validar referencias. |
| `docs/architecture/decisions/README.md` | 4266 | **ESENCIAL** | Índice ADR. |
| `docs/architecture/decisions/ADR-P01-nextjs-consumes-nestjs.md` | 9962 | **ESENCIAL** | Decisión clave vigente. |
| `docs/architecture/decisions/ADR-P02-auth-write-endpoints.md` | 10231 | **ESENCIAL** | Seguridad/contrato de escritura. |
| `docs/architecture/decisions/ADR-P03-logical-deletion.md` | 9383 | **ESENCIAL** | Regla de negocio relevante. |
| `docs/architecture/decisions/ADR-P04-pending-sync-queue.md` | 12112 | **REVISAR** | Parece ADR de propuesta; confirmar estado (aceptado/pendiente/implementado). |
| `docs/architecture/decisions/ADR-P05-category-model-prisma.md` | 4116 | **ESENCIAL** | Modelo categorías. |
| `docs/architecture/decisions/ADR-P06-product-category-relationship.md` | 3482 | **ESENCIAL** | Relación producto-categoría. |
| `docs/architecture/decisions/ADR-P07-payloadid-category-sync.md` | 3427 | **ESENCIAL** | Sync por payloadId. |
| `docs/architecture/decisions/ADR-P08-categoryid-nullable-migration.md` | 3858 | **ESENCIAL** | Migración/compatibilidad. |
| `docs/architecture/decisions/ADR-P09-prevent-delete-category-with-products.md` | 4219 | **ESENCIAL** | Regla de integridad. |
| `docs/architecture/decisions/ADR-P10-categories-module-nestjs.md` | 3788 | **ESENCIAL** | Módulo categorías. |
| `docs/architecture/decisions/ADR-P11-sync-categories-before-products.md` | 3169 | **ESENCIAL** | Orden de sync. |
| `docs/architecture/decisions/ADR-P12-nextjs-categories-via-nestjs.md` | 2731 | **ESENCIAL** | Consumo web vía API. |

### Auditoría integral previa (`docs/auditoria-integral/`) — snapshot histórico
| Ruta | Bytes | Clasificación | Motivo |
|---|---:|---|---|
| `docs/auditoria-integral/00-RESUMEN-EJECUTIVO.md` | 7170 | **CONSOLIDAR** | Útil como histórico; consolidar con esta auditoría 2026 en índice único. |
| `docs/auditoria-integral/01-ARQUITECTURA.md` | 6601 | **CONSOLIDAR** | Overlap con `docs/architecture/*` y auditoría 2026. |
| `docs/auditoria-integral/02-SEO.md` | 7422 | **CONSOLIDAR** | Overlap con `docs/seo-fase-0/*`. |
| `docs/auditoria-integral/03-SEGURIDAD.md` | 8741 | **CONSOLIDAR** | Mantener hallazgos vigentes; fusionar con 2026. |
| `docs/auditoria-integral/04-BACKEND-API-CMS.md` | 8802 | **CONSOLIDAR** | Overlap alto con estado actual/API-CMS. |
| `docs/auditoria-integral/05-BASE-DE-DATOS.md` | 6444 | **CONSOLIDAR** | Overlap con Prisma/ADRs. |
| `docs/auditoria-integral/06-RENDIMIENTO-UX.md` | 4535 | **CONSOLIDAR** | Overlap con frontend-consistency y SEO. |
| `docs/auditoria-integral/07-ECOMMERCE-SAP.md` | 6898 | **REVISAR** | Puede contener supuestos de negocio futuros; validar vigencia. |
| `docs/auditoria-integral/08-CALIDAD-DEL-CODIGO.md` | 4664 | **CONSOLIDAR** | Overlap con auditoría 2026 código. |
| `docs/auditoria-integral/09-INFRAESTRUCTURA-OPERACION.md` | 4954 | **REVISAR** | Validar contra operación real actual. |
| `docs/auditoria-integral/10-PLAN-MAESTRO-MEJORAS.md` | 6356 | **REDUNDANTE** | Redundante con `docs/plan-maestro/*`. |
| `docs/auditoria-integral/11-MATRIZ-DE-TRAZABILIDAD.md` | 8609 | **REVISAR/CONSOLIDAR** | Útil si se mantiene viva; si no, archivar como histórico. |

### Plan maestro (`docs/plan-maestro/`) — planificación
| Ruta | Bytes | Clasificación | Motivo |
|---|---:|---|---|
| `docs/plan-maestro/PLAN-MAESTRO-SAN-PABLO.md` | 9907 | **REVISAR** | Potencialmente útil; validar vigencia frente a prioridades 2026. |
| `docs/plan-maestro/ROADMAP-SDD.md` | 8831 | **REVISAR** | Puede quedar desfasado por avances reales. |
| `docs/plan-maestro/BACKLOG-TECNICO.md` | 10280 | **REVISAR** | Útil como backlog; requiere limpieza/estado actual. |
| `docs/plan-maestro/MATRIZ-DE-RIESGOS.md` | 6382 | **REVISAR** | Útil; actualizar riesgos reales (sync drift, env, mojibake, etc.). |

### SEO fase 0 (`docs/seo-fase-0/`)
| Ruta | Bytes | Clasificación | Motivo |
|---|---:|---|---|
| `docs/seo-fase-0/SEO-FASE-0-DIAGNOSTICO.md` | 8648 | **REVISAR/CONSOLIDAR** | Diagnóstico útil; consolidar con hallazgos SEO actuales. |
| `docs/seo-fase-0/SEO-FASE-0-PENDIENTES.md` | 4028 | **REVISAR** | Convertir pendientes vigentes a backlog único. |

### Frontend consistency (`docs/frontend-consistency/`)
| Ruta | Bytes | Clasificación | Motivo |
|---|---:|---|---|
| `docs/frontend-consistency/FASE-1-DIAGNOSTICO.md` | 11077 | **ESENCIAL (proceso activo)** | Base de decisión aprobada. |
| `docs/frontend-consistency/FASE-2-SISTEMA-VISUAL.md` | 7106 | **ESENCIAL (proceso activo)** | Decisiones aprobadas. |
| `docs/frontend-consistency/FASE-2-ARQUITECTURA-COMPONENTES.md` | 10183 | **ESENCIAL (proceso activo)** | Plan de implementación aprobado. |
| `docs/frontend-consistency/FASE-2-MATRIZ-PAGINAS.md` | 7655 | **ESENCIAL (proceso activo)** | Matriz de ejecución. |
| `docs/frontend-consistency/FASE-3.1-IMPLEMENTACION-TOKENS-PRIMITIVES.md` | 6752 | **ESENCIAL (proceso activo)** | Registro de etapa ejecutada (no commiteada aún). |

## 3. Documentos candidatos a consolidación (sin borrar)

### Grupo A — Auditorías/planes superpuestos
- `docs/auditoria-integral/*` + `docs/plan-maestro/*` + esta `docs/auditoria-2026/*`
- **Acción sugerida:** crear `docs/README.md` índice canónico y marcar snapshots por fecha; mantener historial pero definir "fuente vigente".

### Grupo B — SEO
- `docs/seo-fase-0/*` + secciones SEO de auditoría integral.
- **Acción sugerida:** un solo documento SEO vigente + backlog.

### Grupo C — Frontend consistency
- Ya está bien estructurado por fases.
- **Acción sugerida:** mantener; solo agregar índice y estado de fases.

## 4. Documentos potencialmente obsoletos/redundantes

- **Obsoleto claro:** `README.md` raíz (contenido no informativo).
- **Redundante probable:** `docs/auditoria-integral/10-PLAN-MAESTRO-MEJORAS.md` frente a `docs/plan-maestro/*`.
- **Histórico (no borrar, reclasificar):** `backups/categorias-20261113-081108/respaldo.md`.

## 5. Reglas recomendadas para documentación (gobernanza)

1. Un solo **índice canónico** en `docs/README.md`.
2. Etiquetar documentos como `vigente`, `histórico`, `snapshot` en encabezado.
3. No crear nuevos planes sin enlazarlos al backlog maestro.
4. Toda auditoría nueva debe incluir fecha y alcance (como esta carpeta `auditoria-2026`).
5. Evitar duplicar diagnósticos: actualizar el vigente y dejar snapshot fechado.