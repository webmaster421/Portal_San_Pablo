# 02 - SEO técnico y posicionamiento orgánico

## Estado
**Parcialmente implementado.** Existen fundamentos (robots, sitemap básico, slugs, SSR en páginas de detalle/catálogos), pero faltan elementos críticos para indexación sólida y crecimiento orgánico en ecommerce.

## Evaluación por área

| Elemento | Estado | Evidencia | Hallazgo | Riesgo | Impacto | Recomendación | Prioridad |
|---|---|---|---|---|---|---|---|
| `robots.txt` | Implementado | `apps/web/app/robots.ts` | Permite `/` y `/_next/static/`; sitemap y host configurados | Bajo; no bloquea rutas indeseadas (parámetros/filtros) | Crawl budget desperdiciado en URLs con query | Añadir políticas para parámetros de filtrado/paginación según estrategia SEO | P2 |
| `sitemap.xml` | Parcial | `apps/web/app/sitemap.ts` | Solo incluye home y tags activos; no incluye productos, categorías, subcategorías | Alto | Páginas comerciales indexables pueden descubrirse tarde o no indexarse | Generar sitemap dinámico completo (productos/categorías/subcategorías) con `lastModified` real | P0/P1 |
| Canonical | Parcial | `etiquetas/[slug]/page.tsx` tiene canonical; `productos/[slug]` y categorías/subcategorías no | Canonical inconsistente | Medio/Alto | Duplicados por URL/host/parámetros | Definir `metadataBase` y canonical en todas las rutas indexables | P1 |
| Metadata base/global | Parcial | `app/layout.tsx` título/description genéricos; no `metadataBase` | Falta metadata base para OG/canonical absolutos | Medio | Señales sociales/SEO incompletas | Configurar `metadataBase`, title template, OG/Twitter defaults | P1 |
| Metadata por página de producto | Parcial | `productos/[slug]/page.tsx` solo `title` | Sin description, OG, robots, canonical, imágenes OG | Alto | Bajo CTR y rich results limitados | Generar metadata completa desde producto (description, canonical, OG, noindex si no publicable) | P1 |
| Metadata por categoría/subcategoría | No implementado | `categorias/[slug]/page.tsx`, `subcategorias/[slug]/page.tsx` sin `generateMetadata` | Título/description no específicos | Alto | Pérdida de relevancia semántica en landing pages | Implementar metadata dinámica por entidad | P1 |
| Home SEO | Parcial | `app/page.tsx` es `"use client"` | Contenido principal depende de fetch cliente; metadata genérica del layout | Alto | Indexación/preview menos confiable y peor LCP | Convertir home a Server Component/SSR híbrido con metadata específica | P1 |
| Structured data (Schema.org) | No implementado | No JSON-LD en páginas auditadas | Sin `Product`, `Offer`, `BreadcrumbList`, `Organization`, `WebSite` | Alto | Sin elegibilidad para rich results | Añadir JSON-LD por tipo de página | P1 |
| Breadcrumbs | Parcial | Producto tiene breadcrumb visual; categorías no | Breadcrumb visual no semántico (sin schema), no consistente | Medio | Menor contexto para buscadores | Breadcrumb consistente + `BreadcrumbList` JSON-LD | P2 |
| URLs amigables | Implementado | Rutas por slug (`/productos/[slug]`, `/categorias/[slug]`, `/subcategorias/[slug]`, `/etiquetas/[slug]`) | Buena base | Bajo | Positivo | Mantener y validar unicidad de slugs | P3 |
| Contenido duplicado / filtros parametrizados | Riesgo | Categorías aceptan `q`, `minPrice`, `maxPrice`, `tags`, `features`, `sort`, `page` (`category page`) | No hay canonical/robots para variantes parametrizadas | Alto | Indexación de URLs de baja intención/duplicadas | Definir política: canonical a URL limpia o `noindex,follow` en combinaciones filtradas | P1 |
| Paginación SEO | Parcial | `etiquetas` pagina con `?page=` y links prev/next; categorías usan paginación UI | Sin `rel`/estrategia de indexación; canonicals no ajustados | Medio | Señales débiles en listados profundos | Definir estrategia de paginación (indexable/controlada) y canonical coherente | P2 |
| 404 / not-found | Parcial | `notFound()` usado en detalle/catálogos; no hay `app/not-found.tsx` | 404 genérico por defecto | Bajo/Medio | UX y control SEO limitados | Crear `not-found.tsx` con enlaces útiles y noindex implícito | P2 |
| Indexabilidad / códigos HTTP | Parcial (código) | `notFound()` en páginas; `no-store` en fetches server | No verificado en runtime | Medio | Errores reales pueden diferir | Probar con crawl en entorno desplegado | P2 |
| Imágenes SEO | Parcial | `next/image` usado en componentes (ej. `ProductCard.tsx`), pero producto detalle usa `<img>` | Alt variable; detalle no usa optimización Next Image | Medio | LCP/UX y señales de imagen | Usar `next/image` en detalle, asegurar `alt` editorial y tamaños | P2 |
| Datos de producto (ISBN/autor/editorial/precio/disponibilidad) | Parcial | Modelo tiene ISBN/autor/precio/inventory; UI muestra algunos | No se exponen como datos estructurados | Alto | Rich results no habilitados | Exponer JSON-LD Product/Offer/Book cuando aplique | P1 |
| Jerarquía H1/H2/H3 | Parcial | H1 en páginas de categoría/subcategoría/etiqueta/producto info | Home no muestra H1 server-rendered claro (client component) | Medio | Señal semántica débil en home | Asegurar H1 único SSR en home y estructura consistente | P2 |
| Enlaces internos | Parcial | Header/footer y cards enlazan; footer del producto tiene textos sin links reales | Oportunidad perdida de arquitectura interna | Medio | Menor descubrimiento/crawl | Convertir footer/categorías en enlaces reales a rutas indexables | P2 |
| Contenido editorial SEO (libros/Biblia/catolicismo) | No verificado / bajo en código | No hay landing pages temáticas ni contenido editorial indexable en `app/` | Solo catálogo/transaccional básico | Alto (negocio) | Dificulta posicionar búsquedas informacionales/comerciales | Crear landings por intención (biblias, libros católicos, primera comunión, etc.) | P1 |
| Core Web Vitals (técnico SEO) | Riesgo | Home client-side + múltiples fetches; imágenes remotas localhost | No medido | Alto | Afecta ranking/UX | Medir CWV real/lab y priorizar LCP/INP/CLS | P1 |

## Hallazgos críticos SEO
1. **Sitemap incompleto**: excluye productos/categorías/subcategorías (solo home y tags).
2. **Falta de metadata/canonical/schema en rutas comerciales principales** (producto/categoría/subcategoría).
3. **Home client-side**: limita SSR/SEO y puede degradar LCP.

## Oportunidades de posicionamiento (San Pablo)
- Landings SEO por intención: "libros católicos", "biblias católicas", "libros de espiritualidad", "regalos religiosos", "primera comunión", "formación cristiana".
- Páginas de autor/editorial/colección (futuro) usando campos existentes (`author`) y enriquecimiento CMS.
- Rich results de Producto/Libro (precio, disponibilidad, ISBN, marca/editorial San Pablo).
- Arquitectura de enlaces internos desde home/categorías/blog futuro hacia productos evergreen.

## Recomendaciones priorizadas (resumen)
- **P1:** completar sitemap y metadata/canonical/JSON-LD en producto, categoría, subcategoría y home SSR.
- **P1:** política de indexación para filtros/paginación (`noindex,follow` o canonicalización).
- **P2:** breadcrumbs semánticos, not-found personalizado, enlaces internos reales en footer/header.
- **P2:** optimizar imágenes de detalle con `next/image` y tamaños consistentes. 

## Limitaciones
- No se ejecutó crawl real ni Search Console; no se midieron CWV reales.
- No se verificó respuesta HTTP real de robots/sitemap en entorno desplegado. 
