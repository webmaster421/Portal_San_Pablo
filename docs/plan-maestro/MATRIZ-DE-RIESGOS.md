# Matriz de Riesgos - San Pablo

## Escala
- **Probabilidad:** Alta / Media / Baja.
- **Impacto:** Crítico / Alto / Medio / Bajo.
- **Nivel (guía):** Crítico = P0, Alto = P1, Medio = P2, Bajo = P3.

## Matriz

| ID | Riesgo | Probabilidad | Impacto | Nivel | Señal / evidencia | Mitigación | Responsable técnico sugerido | Trazabilidad |
|---|---|---|---|---|---|---|---|---|
| R-001 | No poder vender online por ausencia de checkout/pagos/órdenes | Alta | Crítico | P0 | `cart` es placeholder; no rutas/modelos de orden/pago | Implementar MVP transaccional (carrito, checkout, orden, pago, estados) | Tech Lead + Backend + Frontend + Producto | Auditoría 07/10; BT-017..BT-019 |
| R-002 | Pérdida de datos o indisponibilidad sin recuperación (sin backups/restore probados) | Media | Crítico | P0/P1 | Solo compose Postgres; sin política backup/restore | Backups automáticos PG/media, pruebas de restauración, runbook | DevOps/Infra | Auditoría 09/10; BT-023 |
| R-003 | Pérdida de posicionamiento SEO por migración de URLs legacy sin mapa 301 aprobado | Alta | Crítico | P0/P1 | SEO Fase 0 detectó cambio masivo de URLs y secciones sin equivalente | Mapa 301 1:1 aprobado por muestra, proxy temporal por sección, validación GSC | SEO Técnico + Backend/Infra + Producto | SEO Fase 0; Auditoría 02; BT-027 |
| R-004 | Indexación pobre del nuevo catálogo por sitemap/metadata/schema incompletos | Alta | Alto | P1 | Sitemap solo home/tags; metadata/canonical incompleta; sin JSON-LD | Completar sitemap/metadata/canonical/JSON-LD y home SSR | Frontend SEO + Tech Lead | Auditoría 02/06; BT-012..BT-015 |
| R-005 | Abuso o caída de API por falta de rate limiting y hardening | Media | Alto | P1 | No Helmet/throttling en `main.ts` | Rate limit, Helmet, límites por endpoint, monitoreo | Backend/API | Auditoría 03/09; BT-004 |
| R-006 | Ingreso de datos inválidos/inconsistentes por falta de validación runtime | Alta | Alto | P1 | DTOs interface; no ValidationPipe global | DTOs class-validator + ValidationPipe global + pruebas | Backend/API | Auditoría 03/04/08; BT-003 |
| R-007 | Desalineación CMS↔API por sync sin cola durable | Media | Alto | P1 | ADR-P04 aceptado pero no implementado; retries solo en proceso | Implementar outbox/worker/reintentos persistentes y alertas | Backend + CMS | ADR-P04; Auditoría 04/09; BT-007 |
| R-008 | Sobreventa o precio incorrecto al operar sin integración SAP gobernada | Alta (al salir a operación) | Crítico | P1 | No SAP; campos comerciales mezclados en CMS/API | Matriz ownership SAP/CMS, conector SAP, campos SAP read-only | Arquitectura + Backend + Negocio | Auditoría 05/07; BT-010/BT-025 |
| R-009 | Exposición de información operativa por endpoint debug público | Media | Medio/Alto | P1 | `GET /api/v1/backend-check` público | Eliminar/proteger endpoint y revisar logs artefactos | Backend/API | Auditoría 03/04; BT-005 |
| R-010 | Uso de autenticación temporal (API key estática) insuficiente para gobierno de usuarios | Media | Alto | P1 | ADR-P02 propone JWT/RBAC; código usa API key | Aceptar temporalmente con controles o implementar JWT/RBAC | Backend/API + Seguridad | ADR-P02; Auditoría 03; BT-002 |
| R-011 | Reconciliación de productos puede marcar/contar mal por filtro incorrecto | Media | Alto | P1 | Criterio `payloadId not undefined` en sync service | Corregir filtro, agregar pruebas y dry-run seguro | Backend/API | Auditoría 05; BT-009 |
| R-012 | Duplicidad de rutas sync categorías cause integración con contrato equivocado | Media | Medio | P2 | Dos rutas de sync categorías | Deprecar una ruta y documentar contrato oficial | Backend/API | Auditoría 04/08; BT-006 |
| R-013 | Drift documental SDD provoque implementaciones duplicadas o contradictorias | Alta | Medio/Alto | P1 | README/arquitectura desactualizados vs código | Actualizar SDD, registrar decisiones y trazabilidad | Tech Lead/Arquitectura | C-01; Auditoría 11; BT-001 |
| R-014 | Degradación de performance por consultas no paginadas y fetches redundantes | Media | Alto | P1 | `GET /products` sin paginación; PDP consulta catálogo completo | Paginar endpoints, endpoint relacionados, caching | Backend + Frontend | Auditoría 04/06; BT-016 |
| R-015 | Baja conversión por UX incompleta y falta de confianza transaccional | Alta | Alto | P1 | Carrito/checkout inexistentes, CTAs no funcionales | MVP ecommerce + estados claros de carga/error/pago | Producto + Frontend + Backend | Auditoría 06/07; BT-017..BT-019 |
| R-016 | Fuga de secretos/configuración por manejo local de `.env` y logs | Media | Alto | P1 | `.env` raíz existe; logs en repo; no inspeccionado contenido | Secret scanning, `.gitignore`, rotación, secret manager | DevOps + Seguridad | Auditoría 03/09; BT-023/BT-024 |
| R-017 | Incompatibilidad de escalado por CMS en SQLite/uploads locales | Media | Alto | P1 | CMS usa SQLite y uploads locales | Migrar CMS DB/archivos a servicios administrados para prod | Infra + CMS | Auditoría 01/09; BT-021/BT-023 |
| R-018 | Regresiones funcionales por baja cobertura E2E/integración | Media | Alto | P1 | Solo specs unitarias puntuales en API | E2E de sync, catálogo, PDP y checkout en CI | QA + Backend + Frontend | Auditoría 08; BT-030 |
| R-019 | Dependencia de decisiones externas (SAP, pasarela, dominio) retrase lanzamiento | Alta | Alto | P1 | SAP/pasarela/URL prod no definidos en repo | Registrar decisiones D-01..D-07 con fechas y responsables | Producto + Arquitectura + Negocio | Auditoría 07/10; BT-001/BT-025 |
| R-020 | Duplicidad de conceptos de catálogo (tags/keywords/categoryName) genere inconsistencias | Media | Medio | P2 | Campos duplicados en schema/sync | Consolidar modelo y reglas editoriales | Backend + CMS + Datos | Auditoría 05/08; BT-011 |

## Top 5 riesgos a gestionar primero
1. **R-001** - No hay ecommerce transaccional.
2. **R-003** - Riesgo SEO por migración legacy sin redirecciones aprobadas.
3. **R-006/R-005** - API sin validación/hardening suficiente.
4. **R-008/R-007** - Inconsistencia comercial/sync (SAP + outbox).
5. **R-002/R-017** - Operación no lista para producción (backups/infra). 

## Seguimiento
- Revisar matriz en cada cierre de fase SDD.
- Todo riesgo P0/P1 debe tener owner, fecha objetivo y criterio de cierre.
- No cerrar riesgos por “documentado”; cerrar solo con evidencia verificable. 
