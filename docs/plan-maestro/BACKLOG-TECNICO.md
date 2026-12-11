# Backlog Técnico Consolidado - San Pablo

## Convenciones
- **Prioridad:** P0 crítico, P1 alto, P2 medio, P3 bajo.
- **Tipo:** `TEC` técnico, `COM` comercial, `MIX` mixto.
- **Estado inicial:** `Pendiente` (salvo marcados como `Parcial/Hecho`).
- **Trazabilidad:** Auditoría (`docs/auditoria-integral/*`), Arquitectura (`docs/architecture/*`), SEO Fase 0 (`docs/seo-fase-0/*`).

## Backlog

| ID | Área | Tipo | Problema | Objetivo | Prioridad | Dependencias | Criterios de aceptación | Estado | Trazabilidad |
|---|---|---|---|---|---|---|---|---|---|
| BT-001 | Gobierno SDD | TEC | Docs de arquitectura desactualizadas frente al código real | Alinear documentación SDD con estado real y decisiones vigentes | P1 | Ninguna | README/arquitectura actualizados; contradicciones C-01 a C-07 registradas con decisión | Pendiente | C-01; Auditoría 01/11; `docs/architecture/README.md` |
| BT-002 | Seguridad API | TEC | Endpoints de escritura no siguen modelo JWT/RBAC diseñado; hay API key estática | Definir e implementar modelo de authz definitivo para admin | P1 | BT-001 | Decisión aprobada (API key temporal o JWT/RBAC). Endpoints de escritura con control de acceso probado y auditado | Parcial | ADR-P02; Auditoría 03/04 |
| BT-003 | Seguridad API | TEC | Falta validación runtime uniforme | Validar entradas con DTOs runtime y ValidationPipe global | P1 | BT-002 (parcial) | `ValidationPipe` global activo; DTOs class-validator; requests inválidas responden 400 consistente; no se aceptan campos extra | Pendiente | Auditoría 03/04/08 |
| BT-004 | Seguridad API | TEC | Falta rate limiting y headers de hardening | Reducir abuso y endurecer HTTP | P1 | BT-003 | Throttling en endpoints públicos/sync/admin; Helmet/headers configurados; pruebas de límite básicas | Pendiente | Auditoría 03/09 |
| BT-005 | Seguridad API | TEC | Endpoint `GET /api/v1/backend-check` público y de diagnóstico | Eliminar exposición innecesaria | P1 | Ninguna | Endpoint eliminado o protegido; sin exposición pública en documentación/cliente | Pendiente | Auditoría 03/04 |
| BT-006 | Arquitectura API | TEC | Ruta sync categorías duplicada | Dejar una sola ruta oficial de sync categorías | P1 | BT-001 | Ruta oficial documentada; ruta duplicada deprecada/eliminada con plan de compatibilidad | Pendiente | C-05; Auditoría 04/08/11 |
| BT-007 | Sync CMS-API | TEC | ADR-P04 outbox/cola persistente no implementada | Garantizar entrega diferida y recuperación de sync | P1 | BT-001 | Eventos pendientes persisten; worker/reintentos; estados `pending/processing/completed/failed`; no pérdida ante caída | Pendiente | ADR-P04; Auditoría 04/05/09 |
| BT-008 | Sync CMS-API | TEC | Idempotencia por evento/replay limitada a ventana HMAC + upsert | Evitar reprocesos ambiguos | P2 | BT-007 | Idempotency key/event ID definida; duplicados no generan efectos no deseados; logs correlacionados | Pendiente | Auditoría 03/04/07 |
| BT-009 | Datos | TEC | Reconciliación productos usa criterio `payloadId not undefined` | Evitar reconciliación incorrecta | P1 | Ninguna | Criterio corregido (`not: null` o equivalente validado); tests de reconciliación cubren nulos/huérfanos | Pendiente | Auditoría 05 |
| BT-010 | Datos | TEC | Ownership comercial SAP vs CMS no gobernado | Separar campos editoriales y comerciales | P1 | BT-001 | Matriz ownership por campo aprobada; campos SAP read-only/no sobrescribibles indebidamente | Parcial | C-06; Auditoría 05/07 |
| BT-011 | Datos | TEC | `Product.isbn` sin unicidad definida; `categoryName` denormalizado; keywords/tags duplicados | Mejorar integridad y consistencia del catálogo | P2 | BT-010 | Regla ISBN definida e implementada; estrategia única de tags/keywords; denormalización justificada o eliminada | Pendiente | Auditoría 05/08 |
| BT-012 | SEO Técnico | MIX | Sitemap incompleto (solo home/tags) | Indexar rutas comerciales clave | P1 | BT-013 | Sitemap incluye productos/categorías/subcategorías activas/publicadas con `lastModified` | Pendiente | Auditoría 02/10 |
| BT-013 | SEO Técnico | TEC | Falta `metadataBase` y política canonical/robots por página | Evitar duplicidad y señales incompletas | P1 | BT-001 | `metadataBase` configurado; canonical en producto/categoría/subcategoría/tag/home; robots coherente para filtros | Pendiente | Auditoría 02 |
| BT-014 | SEO Técnico | MIX | Sin JSON-LD para ecommerce | Habilitar rich results | P1 | BT-013 | JSON-LD válido para Product/Offer/BreadcrumbList/Organization/WebSite en plantillas aplicables | Pendiente | Auditoría 02/07 |
| BT-015 | Frontend/SEO | MIX | Home es CSR con fetch en cascada | Mejorar LCP/SEO y resiliencia | P1 | BT-012 | Home SSR/híbrida; contenido principal en HTML inicial; reducción de requests cliente | Pendiente | Auditoría 02/06 |
| BT-016 | Performance API/Web | TEC | `GET /products` sin paginación; PDP trae todos los productos para relacionados | Reducir carga y latencia | P1 | BT-003 | `/products` paginado; endpoint/consulta de relacionados por categoría/slug con límite; PDP no lista catálogo completo | Pendiente | Auditoría 04/06/08 |
| BT-017 | Frontend/UX | COM | Carrito placeholder sin lógica | Habilitar inicio de funnel comercial | P0 | BT-018 | Carrito con estado persistente, agregar/quitar/actualizar cantidades, totales visibles | Pendiente | Auditoría 06/07 |
| BT-018 | Ecommerce | COM | No existe modelo de orden/pago/cliente | Soportar operación transaccional | P0 | BT-001 | Modelo Prisma y flujo definidos (Order/OrderItem/Payment/Customer/Shipping mínimo) aprobado | Pendiente | Auditoría 07/10 |
| BT-019 | Ecommerce/Pagos | COM | No hay checkout ni pasarela | Cobrar en línea de forma segura | P0 | BT-017, BT-018 | Checkout funcional en pruebas; integración pasarela; confirmación server-side; estados de pago/pedido trazables | Pendiente | Auditoría 07/10 |
| BT-020 | Ecommerce | COM | Inventario no transaccional (solo campo) | Evitar sobreventa | P1 | BT-018, BT-019 | Reserva/decremento atómico o estrategia definida; manejo de agotado en checkout | Pendiente | Auditoría 07 |
| BT-021 | Operación/Infra | TEC | No Dockerfiles de apps ni stack despliegue completo | Despliegue reproducible | P1 | BT-003, BT-004 | Dockerfiles web/api/cms; compose por entorno; arranque documentado | Pendiente | Auditoría 09 |
| BT-022 | CI/CD/Calidad | TEC | No pipeline CI/CD visible | Evitar regresiones y despliegues manuales | P1 | BT-021 | Pipeline ejecuta lint/test/build/audit; bloquea merges en fallo | Pendiente | Auditoría 08/09 |
| BT-023 | Operación | TEC | Sin backups/restore verificados | Asegurar recuperabilidad | P0 | BT-021 | Backups automáticos PG y media; restauración probada y documentada | Pendiente | Auditoría 09/10 |
| BT-024 | Observabilidad | TEC | Logs básicos, sin métricas/alertas | Detectar fallos de API/sync/negocio | P1 | BT-021 | Logs estructurados, health/readiness, métricas y alertas mínimas configuradas | Pendiente | Auditoría 03/09 |
| BT-025 | SAP Integración | MIX | No conector SAP ni contrato de integración | Sincronizar precio/stock/productos desde SAP | P1 | BT-010, BT-007, BT-024 | Contrato SAP aprobado; ingesta idempotente de productos/precio/stock; auditoría de sync | Pendiente | Auditoría 05/07 |
| BT-026 | SAP/Editorial | MIX | No flujo de publicación controlada para productos nuevos SAP | Evitar publicación incompleta | P1 | BT-025 | Productos SAP ingresan como borrador técnico; CMS completa editorial; regla de publicación aplicada | Pendiente | Auditoría 07 |
| BT-027 | SEO Migración Legacy | COM | Riesgo de pérdida SEO por cambio de URLs legacy (sanpablo.co) | Preservar y mejorar tráfico orgánico | P1 | BT-012, BT-013 | Mapa 301 1:1 aprobado (muestra validada), reglas por sección, sin redirecciones masivas no aprobadas | Pendiente | SEO Fase 0; Auditoría 02/10 |
| BT-028 | SEO Contenido | COM | Faltan landings/rutas de intención comercial (legacy y nuevas) | Capturar demanda de búsquedas San Pablo | P2 | BT-013, BT-027 | Landings prioritarias publicadas con metadata/schema y enlazado interno | Pendiente | Auditoría 02/07; SEO Fase 0 |
| BT-029 | Datos/Modelo | TEC | Modelo no contempla variantes/órdenes/inventario por sede/logística | Escalar operación ecommerce | P2 | BT-018 | Extensión de modelo aprobada (variantes/inventario/envíos) con migración segura | Pendiente | Auditoría 05/07 |
| BT-030 | Calidad | TEC | Cobertura E2E/integración insuficiente | Prevenir regresiones en flujos críticos | P1 | BT-022 | E2E para sync, catálogo, PDP, carrito/checkout (cuando exista) en CI | Pendiente | Auditoría 08 |

## Decisiones que requieren aprobación (antes de implementar)

| Decisión | Opciones | Impacto | Recomendación inicial | Relacionados |
|---|---|---|---|---|
| D-01 Auth admin API | Mantener API key temporal / implementar JWT+RBAC (ADR-P02) | Seguridad y esfuerzo | API key solo corto plazo + plan JWT/RBAC | BT-002 |
| D-02 Soft delete completo | Solo `visible/status` / agregar `deletedAt/deletedBy` (ADR-P03) | Auditoría y trazabilidad | Agregar `deletedAt/deletedBy` en fase de datos | BT-010, BT-011 |
| D-03 Sync resiliente | Mantener retries en proceso / Outbox+worker (ADR-P04) | Consistencia operativa | Outbox+worker (ADR-P04) | BT-007 |
| D-04 Ownership de campos | CMS edita comercial / SAP maestro comercial | Integridad precio/stock | SAP comercial, CMS editorial | BT-010, BT-025 |
| D-05 Ruta sync categorías | Mantener ambas / deprecar una | Contratos e integraciones | Una sola ruta oficial (`/api/v1/sync/categories`) | BT-006 |
| D-06 SEO migración legacy | Proxy/migrar/redirigir/retirar por sección | Tráfico orgánico | 301 solo equivalencia real + proxy temporal donde aplique | BT-027 |
| D-07 Dominio/URL pública | Definir `NEXT_PUBLIC_SITE_URL` y canonicals | SEO y sitemap | Fijar dominio prod antes de fase SEO final | BT-012, BT-013 | 

## Notas de no duplicación
- ADR-P01/P12 ya están mayormente implementados en consumo web→API; no reimplementar, solo cerrar brechas (caching/timeout/contratos).
- Soft delete de productos ya existe en forma mínima; no duplicar con otro mecanismo, evolucionarlo según D-02.
- HMAC sync ya existe; no reemplazar por JWT para sync máquina-a-máquina. 

