# 10 - Plan maestro de mejoras

## Objetivo
Convertir la base actual (MVP técnico) en un ecommerce San Pablo listo para producción, con crecimiento SEO, operación segura y capacidad de integración SAP.

## Principios de ejecución
- Priorizar riesgos P0/P1 antes de nuevas funcionalidades.
- Cambios pequeños, verificables, con rollback.
- Mantener separación de responsabilidades (CMS editorial / API negocio / Web consumo).
- No romper contratos sin versionado y plan de migración.

## Backlog priorizado (consolidado)

| ID | Prioridad | Área | Hallazgo | Acción recomendada | Dependencias | Criterio de aceptación |
|---|---|---|---|---|---|---|
| PM-01 | P0 | Ecommerce | No existe checkout/pagos/órdenes | Diseñar e implementar flujo transaccional mínimo (carrito real, checkout, orden, pago) | Modelo de datos + pasarela + UX | Usuario completa compra de prueba y se registra orden/pago con estados |
| PM-02 | P0 | Operación | Sin backups/restore verificados | Implementar backups automáticos PG + media CMS + prueba de restauración | Infra objetivo definida | Restauración exitosa documentada en entorno de prueba |
| PM-03 | P1 | SEO | Sitemap incompleto y metadata/canonical faltante en rutas clave | Completar sitemap (productos/categorías/subcategorías), metadataBase, canonical, OG, robots por página | Definir `NEXT_PUBLIC_SITE_URL` prod | Sitemap incluye URLs indexables reales; páginas clave con metadata/canonical válidos |
| PM-04 | P1 | SEO/UX | Home CSR con fetch en cascada | Refactor home a SSR/híbrido con datos server-side y carga progresiva | API estable | HTML inicial contiene contenido/H1/metadata; mejora LCP en medición lab |
| PM-05 | P1 | API Seguridad | Sin ValidationPipe global ni DTOs runtime | Implementar DTOs class-validator + ValidationPipe global (`whitelist`, `forbidNonWhitelisted`) | Decisión de estándar de errores | Requests inválidos responden 400 consistente; no se aceptan campos extra |
| PM-06 | P1 | API Seguridad | Sin rate limit/helmet | Añadir throttling y hardening HTTP | PM-05 | Límites activos en endpoints públicos/sync; headers seguridad presentes |
| PM-07 | P1 | Arquitectura/Sync | Sync sin cola durable; riesgo de drift CMS/API | Implementar outbox/cola/reintentos persistentes + monitoreo de sync | PM-09 observabilidad base | Eventos sync trazables con estado, reintentos y alertas |
| PM-08 | P1 | Datos | Ownership comercial SAP no gobernado | Definir matriz de ownership por campo y hacer campos SAP read-only en CMS | Modelo SAP definido | Campos SAP no editables en CMS; API solo acepta fuente autorizada |
| PM-09 | P1 | Infra/Operación | Sin Dockerfiles/CI/CD/observabilidad | Crear Dockerfiles, pipeline CI (lint/test/build/audit), logging estructurado y métricas | PM-02 | Pipeline ejecuta quality gates; despliegue reproducible |
| PM-10 | P1 | SEO Ecommerce | Sin schema.org en PDP/catálogos | Implementar JSON-LD `Product/Offer/BreadcrumbList/Organization/WebSite` | PM-03 | Rich Results Test sin errores críticos en plantillas |
| PM-11 | P1 | API/Perf | `GET /products` sin paginación; PDP trae catálogo completo para relacionados | Paginar productos y crear endpoint de relacionados | Contrato frontend | PDP no consulta listado completo; endpoints paginados con límites |
| PM-12 | P2 | API calidad | Duplicidad endpoint sync categorías y endpoint debug público | Deprecar ruta duplicada y proteger/eliminar `backend-check` | Comunicación de contrato | Solo una ruta sync oficial documentada; no exposición debug pública |
| PM-13 | P2 | Datos | Riesgos de consistencia (ISBN no único, keywords/tags duplicados, categoryName denormalizado) | Normalizar reglas de datos e índices/constraints | Análisis de datos existentes | Reglas de unicidad/normalización aprobadas y migradas sin pérdida |
| PM-14 | P2 | Frontend UX | Cart placeholder y CTAs no funcionales | Implementar estado de carrito persistente y UX de errores/carga | PM-01 parcial | Carrito conserva items, calcula totales y maneja estados vacíos/error |
| PM-15 | P2 | Seguridad/Operación | Gestión de secretos/logs operativos en workspace | Política de secretos, limpieza de artefactos, rotación y SCA en CI | PM-09 | Sin secretos en repo; auditoría de dependencias en pipeline |

## Fases recomendadas

### Fase 0 - Estabilización (1-2 semanas)
- PM-02, PM-05, PM-06, PM-09 (mínimo viable), PM-12.
- **Salida:** entorno seguro básico y desplegable.

### Fase 1 - SEO técnico y performance base (1-2 semanas)
- PM-03, PM-04, PM-10, PM-11.
- **Salida:** rutas indexables con metadata completa y mejor rendimiento.

### Fase 2 - Comercio transaccional MVP (2-4 semanas)
- PM-01, PM-14, modelado de órdenes/pagos.
- **Salida:** compra punta a punta en entorno de pruebas.

### Fase 3 - Preparación SAP productiva (2-4 semanas)
- PM-08, PM-07, contratos SAP, reconciliación y monitoreo.
- **Salida:** sincronización confiable SAP/CMS/API con ownership claro.

## 5 tareas más importantes (orden recomendado)
1. **Definir e implementar MVP transaccional** (carrito, checkout, orden, pago) con modelo de datos y estados.
2. **Endurecer API** (ValidationPipe/DTOs runtime, rate limit, Helmet, limpieza endpoints debug).
3. **Corregir SEO técnico base** (sitemap completo, metadata/canonical/JSON-LD, home SSR).
4. **Preparar operación/producción** (Dockerfiles, CI/CD, secretos, backups, monitoreo).
5. **Formalizar integración SAP por ownership** (campos maestros SAP, sync robusto con cola/outbox y auditoría).

## KPIs y medición post-lanzamiento
- **SEO:** páginas indexadas, impresiones/clics/CTR (GSC), posiciones por categoría/producto, cobertura sitemap.
- **Rendimiento:** LCP/INP/CLS (RUM + lab), TTFB API, tasa de errores JS.
- **Comercial:** tasa de conversión, abandono carrito/checkout, ingresos, ticket promedio.
- **Operación:** uptime API/web/CMS, error rate 5xx, latencia p95, éxito de sync CMS/SAP.
- **Datos:** divergencias de stock/precio entre SAP y storefront, eventos de sync fallidos/reintentados.

## Dependencias críticas
- Definición de pasarela de pago y flujo fiscal/contable.
- Definición de contrato SAP (campos, frecuencia, fuente de verdad, ambientes).
- Definición de dominio/URL pública de producción para SEO (`NEXT_PUBLIC_SITE_URL`).
- Infraestructura destino (AWS) y responsabilidades operativas. 
