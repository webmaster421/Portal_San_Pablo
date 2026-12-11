# 06 - Rendimiento y UX

## Estado
**Parcialmente implementado.** La UI tiene estructura de catálogo y componentes reutilizables, pero hay decisiones que penalizan rendimiento/SEO (home cliente, fetches redundantes, falta de caching uniforme).

## Evaluación

| Elemento | Estado | Evidencia | Hallazgo | Riesgo | Impacto | Recomendación | Prioridad |
|---|---|---|---|---|---|---|---|
| Renderizado home | Parcial | `apps/web/app/page.tsx` `"use client"` + 4 `useEffect` | Home CSR con cascada de requests al navegador | LCP/INP pobres en red móvil | Peor UX y SEO | Pasar a Server Component y cargar datos en servidor/streaming | P1 |
| Renderizado catálogo/detalle | Parcial | páginas categoría/subcategoría/tag/producto son server components | Buen base SSR, pero varias usan `cache: "no-store"` | Mayor TTFB y carga al API | Escala pobre | Definir estrategia `revalidate`/tags por tipo de contenido | P1 |
| Fetch duplicado/redundante | Riesgo | Producto detalle llama `getProductBySlug` y luego `getProducts()` completo para relacionados (`productos/[slug]/page.tsx`) | Trae todo el catálogo para filtrar 4 items | Costo creciente con catálogo | Lentitud y consumo innecesario | Endpoint de relacionados por categoría/id/slug con límite | P1 |
| API `GET /products` sin paginación | Riesgo | `products.controller.ts`/`service.ts` | Lista completa publicada/visible | Respuestas grandes | Lentitud/timeouts | Paginar y limitar por defecto | P1 |
| Caching frontend | Parcial | `api-client.ts` usa `fetch` con `init`; servicios mezclan `revalidate:60` y `no-store` | Inconsistencia de cache | Datos frescos pero lentos / o cache inadvertido | UX impredecible | Estandarizar política por recurso (banners, categorías, productos) | P2 |
| Imágenes | Parcial | `next.config.ts` remotePatterns localhost CMS; `ProductCard` usa `next/image`; detalle usa `<img>` | Detalle no aprovecha optimización de Next Image | LCP alto en PDP | Peor rendimiento móvil | Usar `next/image` en PDP, tamaños responsivos y priority selectivo | P2 |
| Carga de scripts/UI | Parcial | Home importa Swiper y muchos componentes cliente | JS cliente en home completo | INP/LCP afectados | Más JS del necesario | Reducir client boundary; lazy-load carruseles no críticos | P2 |
| Paginación y filtros catálogo | Implementado (base) | API y web soportan page/limit/sort/q/price/tags/features | Funcionalidad útil | Complejidad de URLs para SEO | Bueno para UX, riesgo SEO | Mantener y añadir controles UX (estado de carga, reset, accesibilidad) | P2 |
| Responsive | Parcial | Clases Tailwind/mobile nav/sidebar overlay presentes | Diseño responsive implementado en código | No verificado visualmente | Riesgo de quiebres en dispositivos reales | Pruebas responsive manuales/automatizadas | P2 |
| Accesibilidad | Parcial | Uso de labels/aria en algunos controles (botones, nav) | No auditoría formal; hay textos/etiquetas inconsistentes y encoding raro en carrito | Barreras de acceso | UX/legal/SEO afectado | Auditoría WCAG básica (teclado, contraste, labels, semántica) | P2 |
| Estado de carga / errores UX | Parcial | Home maneja loading banners/categorías; catálogos server-side con fallback vacío | Fallbacks silenciosos (`catch -> []`) | Usuario ve vacío sin causa | Confusión y pérdida de conversión | Diseñar estados vacíos/error con retry y observabilidad | P2 |
| Carrito/checkout UX | No implementado | `cart/page.tsx` es esqueleto; no flujo completo | Sin compra real | Bloqueador comercial | No conversión ecommerce | Implementar carrito real, checkout y estados de pedido | P0/P1 |

## Core Web Vitals (estimación por evidencia, no medición)
| Métrica | Estado | Evidencia | Riesgo |
|---|---|---|---|
| LCP | No medido (riesgo alto) | Home CSR, imágenes hero/banner, PDP con `<img>` | Probable LCP alto en móvil |
| INP | No medido (riesgo medio/alto) | Home con JS cliente + carruseles | Interacción degradada en dispositivos bajos |
| CLS | No medido (riesgo medio) | imágenes/dimensiones no siempre controladas; skeletons presentes | Saltos visuales posibles |

## Hallazgos prioritarios
- **P1:** Convertir home a SSR/híbrido y eliminar cascada de fetch en cliente.
- **P1:** Quitar `getProducts()` completo del PDP; crear endpoint de relacionados.
- **P1:** Paginar `GET /api/v1/products` y estandarizar cache.
- **P2:** Optimizar imágenes PDP y reducir JS cliente.

## Limitaciones
- No se ejecutaron Lighthouse, WebPageTest ni métricas RUM.
- No se midieron tiempos reales de API/DB. 
