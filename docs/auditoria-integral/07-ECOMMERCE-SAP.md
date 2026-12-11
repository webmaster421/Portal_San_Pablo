# 07 - Ecommerce y preparación SAP

## Estado
**MVP de catálogo (parcial).** El proyecto soporta navegación y consulta de catálogo; no implementa operación comercial transaccional ni integración SAP.

## A. Capacidades ecommerce verificadas

| Elemento | Estado | Evidencia | Hallazgo | Riesgo | Impacto | Recomendación | Prioridad |
|---|---|---|---|---|---|---|---|
| Catálogo de productos | Implementado | `GET /api/v1/products`, web home/listados | Productos publicados/visibles consumibles | Bajo | Base funcional | Mantener paginación/filtros consistentes | P2 |
| Ficha de producto (PDP) | Implementado | `apps/web/app/productos/[slug]/page.tsx` | Muestra título, precio, imagen, descripción, metadata básica | Medio | Conversión limitada sin confianza/SEO completo | Mejorar SEO, disponibilidad real, CTAs funcionales | P1 |
| Categorías/subcategorías | Implementado | API + páginas Next `/categorias/[slug]`, `/subcategorias/[slug]` | Navegación por jerarquía disponible | Medio | Duplicados/SEO si no se gobierna | Definir reglas editoriales y SEO de facetas | P2 |
| Etiquetas (tags) | Implementado | API tags + `/etiquetas/[slug]` con metadata/canonical | Buena base SEO para landings de etiqueta | Bajo/Medio | Escalabilidad de contenido | Curar tags con intención de búsqueda | P2 |
| Banners home | Implementado | Banners API/CMS/web | Programación por fechas y activación | Bajo | Operación marketing básica | Añadir métricas de clic/CTR | P3 |
| Carrito | No implementado (solo UI placeholder) | `apps/web/app/cart/page.tsx` | Esqueleto visual, sin estado de carrito, sin items reales | Crítico comercial | No hay compra | Implementar carrito (estado, persistencia, cantidades, totales) | P0 |
| Checkout | No implementado | No rutas `/checkout` ni flujo de pago | Sin captura de datos de compra | Crítico comercial | No conversión | Diseñar checkout (datos, envío, resumen, impuestos) | P0 |
| Pasarela de pagos | No implementado | No integración PayU/Wompi/etc. en código | Sin procesamiento de pagos | Crítico | No ventas online | Integrar pasarela con confirmación server-side | P0 |
| Órdenes/pedidos | No implementado | No modelos Prisma de orden/pago/cliente | No trazabilidad transaccional | Crítico | No operación | Modelar Order/OrderItem/Payment/Shipment | P0 |
| Gestión de inventario transaccional | Parcial | Campo `inventory` en Product | Solo campo informativo; no reservas/decremento atómico | Alto | Sobreventa posible | Implementar reservas y movimientos de inventario | P1 |
| Precios/impuestos | Parcial | Campos `price`, `appliesTax`, `taxValue` | Sin motor de precios/promociones/impuestos totalizado | Alto | Cálculos incorrectos | Definir reglas de pricing e impuestos por fuente SAP | P1 |
| Cuentas de usuario / historial | No implementado | No auth cliente/storefront | Sin login/registro/perfil | Medio/Alto | Menor retención y autogestión | Definir estrategia de identidad cliente | P1 |
| Logística/envíos | No implementado | No modelos/campos de envío en API web | Sin cálculo de envío/guías | Alto | Operación manual incompleta | Integrar reglas/logística y tracking | P1 |

## B. Flujos de compra (estado real)
- **Descubrimiento:** implementado (home/categorías/subcategorías/tags/producto).
- **Selección de producto:** parcial (PDP informativa, CTA "Agregar al carrito" visual sin lógica real).
- **Carrito:** placeholder.
- **Checkout:** no existe.
- **Pago:** no existe.
- **Confirmación/estado pedido:** no existe.
- **Postventa (historial/seguimiento):** no existe.

## C. Preparación para integración SAP

### Evidencia de preparación existente
- Identificador externo `payloadId` único por entidad sincronizada (`schema.prisma`) útil para mapear IDs externos.
- Sync idempotente por upsert en categorías/productos/subcategorías/tags/banners.
- En `SyncService.upsertProduct` (Fase 1) se **ignoran** campos comerciales enviados por Payload en update (`price`, `inventory`, `appliesTax`, `taxValue`, `weight`) y se registran advertencias.
- Endpoints de sincronización protegidos por HMAC.
- Reconciliación de productos huérfanos disponible (manual, protegida).

### Brechas para SAP (no implementado)

| Elemento | Estado | Evidencia | Hallazgo | Riesgo | Impacto | Recomendación | Prioridad |
|---|---|---|---|---|---|---|---|
| Conector SAP (API/ETL/jobs) | No implementado | No código SAP en repo | No existe integración | Alto | Imposible sincronizar ERP | Diseñar conector SAP (pull/push) con scheduler/cola | P1 |
| Modelo canónico de integración SAP | No implementado | No contratos/mapeos SAP | No hay mapping de campos SAP->dominio | Alto | Errores de datos | Definir diccionario de campos y ownership por sistema | P1 |
| Ownership comercial estricto | Parcial | CMS aún edita/contiene campos comerciales en `Products.ts`; API solo ignora en update sync | CMS puede mostrar/editar valores que no gobiernan la fuente final | Alto | Confusión operativa | Separar campos SAP (solo lectura en CMS/API) y campos editoriales | P1 |
| Ingesta de inventario/precio desde SAP | No implementado | No endpoints/jobs SAP | No se actualizan precios/stock desde ERP | Crítico cuando se opere | Sobreventa/precio incorrecto | Endpoint/worker SAP firmado + validaciones + auditoría | P1 |
| Publicación controlada de productos nuevos SAP | No implementado | No workflow de revisión | No hay estado "pendiente revisión editorial" | Medio/Alto | Publicación incompleta/incorrecta | Flujo: SAP crea borrador técnico -> editorial completa SEO/contenido -> publica | P1 |
| Idempotencia de eventos SAP (event ID) | Parcial | Upsert por payloadId; no event store | No hay deduplicación por evento/versión SAP | Medio | Reprocesos ambiguos | Agregar `externalEventId`/versionado/outbox | P2 |
| Monitoreo de sincronización | No implementado | Solo logs consola | Sin métricas/alertas de sync | Alto | Fallos silenciosos | Registrar jobs, estado, reintentos, alertas | P1 |

## D. Modelo operativo recomendado (objetivo)
- **SAP:** maestro comercial (precio, inventario, disponibilidad, impuestos base, SKU/ISBN maestro).
- **Payload CMS:** maestro editorial (título SEO, descripción, imágenes, contenido rico, categoría editorial, tags, visibilidad editorial).
- **NestJS/PostgreSQL:** capa de distribución/consulta para storefront y punto de integración controlado.

## Conclusión
El proyecto está **bien encaminado en catálogo y sincronización CMS→API**, pero **no está listo para operación ecommerce ni integración SAP productiva**. La prioridad comercial es implementar flujo transaccional mínimo y, en paralelo, definir contrato de ownership SAP/CMS. 

## Limitaciones
- No hay documentación funcional de SAP en el repo (campos, frecuencia, transporte, credenciales, ambientes).
- No se verificaron SLAs ni volumen esperado de sincronización. 
