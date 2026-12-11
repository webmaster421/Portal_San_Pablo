# Roadmap SDD - San Pablo

## Propósito
Roadmap de ejecución basado en Specification Driven Development para convertir la auditoría en entregas controladas, sin duplicar trabajo ni contradecir ADRs aprobados.

## Reglas de gobierno SDD
1. **No código sin especificación aprobada** para cambios de alcance medio/alto.
2. **No contradicción silenciosa con ADRs**: si una decisión cambia, crear ADR de actualización.
3. **Trazabilidad obligatoria:** cada tarea debe mapear a auditoría/ADR/SEO Fase 0.
4. **Validación antes de avanzar:** no pasar de fase sin evidencia.
5. **Cambios pequeños y reversibles:** especialmente en seguridad, sync y SEO.

## Mapa de fases

| Fase | Objetivo | Prioridad | Resultado esperado |
|---|---|---|---|
| F0 | Alineación SDD y decisiones | P1 | Backlog y decisiones aprobadas |
| F1 | Hardening API y seguridad | P1 | API segura/validada |
| F2 | SEO técnico y performance | P1 | Catálogo indexable y rápido |
| F3 | Operación productiva | P0/P1 | Entorno desplegable y recuperable |
| F4 | MVP ecommerce transaccional | P0 | Compra punta a punta |
| F5 | SAP + consistencia comercial | P1 | Sync comercial confiable |
| F6 | Crecimiento SEO y optimización | P2 | Tráfico/conversión en crecimiento |

## Fase 0 — Alineación SDD y decisiones
**Duración sugerida:** 2-5 días.

### Especificaciones requeridas
- `SDD-F0-01` Consolidación de hallazgos auditoría vs ADRs (este paquete).
- `SDD-F0-02` Decisión auth admin (D-01: API key temporal vs JWT/RBAC).
- `SDD-F0-03` Decisión ownership de campos SAP/CMS (D-04).
- `SDD-F0-04` Decisión estrategia sync resiliente/outbox (D-03).
- `SDD-F0-05` Decisión migración SEO legacy (D-06).

### Diseño técnico
- Matriz de contratos actuales (API, CMS sync, Web).
- Matriz de ownership de datos por campo (Product/Category/etc.).
- Diagrama de estado objetivo de sync (CMS/SAP/API).

### Implementación
- No implementación de código funcional (solo artefactos SDD).
- Actualización documental controlada si se aprueba.

### Validaciones
- Revisión y aprobación por Tech Lead/Producto/SEO.
- Registro de decisiones D-01..D-07.

### Condición para avanzar
- Decisiones P1 aprobadas (D-01, D-03, D-04, D-07 mínimo).

---

## Fase 1 — Hardening API y seguridad
**Duración sugerida:** 1-2 semanas.

### Especificaciones requeridas
- `SDD-F1-01` Validación runtime y contrato de errores API.
- `SDD-F1-02` Hardening HTTP (throttling, Helmet, CORS por entorno).
- `SDD-F1-03` Política de autenticación/autorización admin.
- `SDD-F1-04` Depuración de endpoints y artefactos sensibles.

### Diseño técnico
- DTOs class-validator por endpoint.
- `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`).
- Política de rate limit por ruta (public/sync/admin).
- Estandarización de errores y logging.

### Implementación (cuando se apruebe)
- Endpoints públicos/admin/sync con validación uniforme.
- Eliminar/proteger `backend-check`.
- Deprecar ruta duplicada sync categorías.

### Validaciones
- Pruebas unitarias/integración para validación y guards.
- Pruebas de 400/401/403/429.
- Revisión de seguridad defensiva (checklist SEC).

### Condición para avanzar
- Sin endpoints de escritura sin control.
- Validación runtime activa en rutas críticas.
- Riesgos R-005/R-006/R-009 mitigados con evidencia.

---

## Fase 2 — SEO técnico y performance
**Duración sugerida:** 1-2 semanas.

### Especificaciones requeridas
- `SDD-F2-01` SEO técnico catálogo (canonical, metadata, robots, sitemap).
- `SDD-F2-02` Datos estructurados ecommerce (JSON-LD).
- `SDD-F2-03` Performance renderizado web (home SSR/híbrido, caching).
- `SDD-F2-04` Contrato API para catálogo eficiente (paginación/relacionados).

### Diseño técnico
- Plantillas de metadata por tipo de ruta.
- Política de indexación para filtros/paginación.
- Estrategia de cache/revalidate por recurso.
- Contrato para productos relacionados.

### Implementación (cuando se apruebe)
- Sitemap completo (productos/categorías/subcategorías).
- Metadata/canonical/OG/Twitter/JSON-LD.
- Home SSR/híbrido.
- Paginar `/products` y evitar fetch masivo en PDP.

### Validaciones
- Validación de sitemap/robots/canonical en entorno de prueba.
- Rich Results Test (plantillas).
- Lighthouse/lab CWV antes/después.
- Pruebas de no regresión en rutas de catálogo.

### Condición para avanzar
- Rutas comerciales indexables con metadata y canonical correctos.
- Sin sitemap parcial para catálogo.
- Mejora medible en LCP/TTFB de home y PDP.

---

## Fase 3 — Operación productiva
**Duración sugerida:** 1-2 semanas.

### Especificaciones requeridas
- `SDD-F3-01` Contenedores y despliegue.
- `SDD-F3-02` CI/CD y quality gates.
- `SDD-F3-03` Backups/restore y continuidad.
- `SDD-F3-04` Observabilidad y alertas.

### Diseño técnico
- Dockerfiles por app (web/api/cms) y compose por entorno.
- Pipeline CI (lint/test/build/audit).
- Estrategia RPO/RTO, backups y restore test.
- Logging estructurado, métricas, healthchecks.

### Implementación (cuando se apruebe)
- Infra de ejecución reproducible.
- Secret management.
- Monitoreo/alertas.

### Validaciones
- Build/deploy en ambiente staging.
- Prueba de restauración documentada.
- Alertas de caída/sync fallido simuladas.

### Condición para avanzar
- Despliegue reproducible.
- Backup/restore probado.
- Observabilidad mínima activa.

---

## Fase 4 — MVP Ecommerce transaccional
**Duración sugerida:** 2-4 semanas.

### Especificaciones requeridas
- `SDD-F4-01` Modelo de carrito y checkout.
- `SDD-F4-02` Modelo de órdenes/pagos/estados.
- `SDD-F4-03` Integración pasarela de pago.
- `SDD-F4-04` UX de compra y manejo de errores.

### Diseño técnico
- Esquema de datos (Customer/Order/OrderItem/Payment/Shipment mínimo).
- Máquina de estados de orden/pago.
- Idempotencia en callbacks/webhooks de pago.
- Política de inventario/precio al confirmar.

### Implementación (cuando se apruebe)
- Carrito real persistente.
- Checkout y pago.
- Confirmación y consulta de pedido.

### Validaciones
- E2E de compra feliz y fallida.
- Pruebas de idempotencia de pago.
- Pruebas móviles/desktop.

### Condición para avanzar
- Compra punta a punta en staging.
- Sin sobreventa en escenarios de prueba definidos.

---

## Fase 5 — SAP y consistencia comercial
**Duración sugerida:** 2-4 semanas.

### Especificaciones requeridas
- `SDD-F5-01` Contrato de integración SAP.
- `SDD-F5-02` Ownership de datos SAP/CMS/API.
- `SDD-F5-03` Ingesta idempotente y reconciliación.
- `SDD-F5-04` Publicación controlada de productos nuevos.

### Diseño técnico
- Mapeo de campos SAP->modelo interno.
- Event IDs, versionado, outbox/cola.
- Reglas de publicación (borrador técnico vs publicado).

### Implementación (cuando se apruebe)
- Conector SAP.
- Jobs de inventario/precio.
- Panel/indicadores de estado de sync.

### Validaciones
- Pruebas de idempotencia/reintento/reconciliación.
- Validación de no sobrescritura de campos SAP por CMS.
- Simulación de caída y recuperación.

### Condición para avanzar
- Precio/stock consistentes en pruebas integradas.
- Auditoría de sync disponible.

---

## Fase 6 — Crecimiento SEO y optimización
**Duración sugerida:** continua.

### Especificaciones requeridas
- `SDD-F6-01` Migración SEO legacy (mapa 301 aprobado).
- `SDD-F6-02` Landings comerciales y contenido editorial.
- `SDD-F6-03` Medición CRO/CWV/RUM.

### Diseño técnico
- Matriz URL legacy -> URL nueva (solo equivalencias reales).
- Arquitectura de contenido y enlazado interno.
- Plan de medición (GSC, GA4, RUM).

### Implementación (cuando se apruebe)
- Redirects 301 controlados por lotes.
- Landings y contenidos.
- Mejoras UX/CRO.

### Validaciones
- Validación por lotes de redirects (muestra y luego total).
- Monitoreo GSC de cobertura/CTR/posiciones.
- Seguimiento CWV y conversión.

### Condición para avanzar
- Sin incremento anómalo de 404/caída de indexación tras cada lote.
- Mejora sostenida de KPIs priorizados.

## Secuencia recomendada (resumen)
1. **F0** (decisiones y SDD)  
2. **F1** (seguridad/validación) en paralelo parcial con **F2** (SEO técnico)  
3. **F3** (operación)  
4. **F4** (ecommerce MVP)  
5. **F5** (SAP)  
6. **F6** (crecimiento SEO continuo)

## Criterios globales de "Definition of Done"
- Especificación aprobada y trazada.
- Implementación con pruebas (unitarias/integración/E2E según fase).
- Sin secretos expuestos.
- Validación técnica y funcional documentada.
- Métricas/KPIs definidos para monitoreo post-cambio. 

## Dependencias externas (bloqueantes)
- Pasarela de pago y condiciones comerciales/fiscales.
- Contrato SAP y acceso a ambientes.
- Dominio público definitivo y acceso GSC.
- Decisión de infraestructura producción (AWS) y responsables operativos.