# FASE 1 — Diagnóstico de consistencia visual frontend (San Pablo)

**Fecha:** 2026-12-11  
**Alcance:** pps/web (Next.js 16 + React 19 + Tailwind CSS 4)  
**Tipo:** auditoría de código (solo lectura). No se realizaron cambios de código/estilos/configuración.  
**Nota de método:** inspección estática de rutas, layouts, componentes y estilos. No hubo inspección visual completa en navegador para todas las vistas; se verificó una medición DOM puntual en PDP (móvil/escritorio) en una sesión previa.

## 1) Inventario inspeccionado

### Rutas (App Router)
- pp/layout.tsx (layout raíz)
- pp/page.tsx (home, client)
- pp/categorias/[slug]/page.tsx
- pp/subcategorias/[slug]/page.tsx
- pp/etiquetas/[slug]/page.tsx
- pp/productos/[slug]/page.tsx
- pp/cart/page.tsx
- pp/cart/layout.tsx
- pp/globals.css

### Componentes/layout compartidos
- components/layout/header.tsx, components/layout/sidebar.tsx
- components/home/* (hero, categorías, sidebars, bottom nav, overlay)
- components/catalog/CatalogWithFilters.tsx, FilterSidebarContent.tsx, RecommendedProductsCarousel.tsx
- components/product/* (galería, info, tabs, trust)
- components/ProductCard.tsx
- components/ui/* (placeholders/icons/skeletons)

### Servicios/tipos revisados para contexto de datos
- 	ypes/category.ts, 	ypes/subcategory.ts, 	ypes/product.ts
- Uso de servicios en páginas de categoría/subcategoría/etiquetas/PDP/home.

## 2) Hallazgos principales (inconsistencias)

### A. Shells / layouts de página inconsistentes (ALTA)
Existen 4 patrones de página distintos sin layout público compartido:
1. **Home (dashboard)**: Sidebar + Header + contenido + HomeRightSidebar + MobileBottomNav (pp/page.tsx).
2. **PDP (storefront)**: header/footer/announcement bar implementados inline dentro de pp/productos/[slug]/page.tsx (StoreHeader, Footer, AnnouncementBar) con CTA móvil fijo.
3. **Categoría**: nuevo header editorial inline (CategoryHeaderNav) + hero + franja de búsqueda; no reutiliza header/footer de PDP.
4. **Subcategoría / Etiquetas / Carrito**: headers simples locales (Volver al inicio / Regresar) con estilos y estructura diferentes.

**Impacto:** navegación, branding y sensación de producto cambian entre rutas; aumenta duplicación y costo de mantenimiento.

### B. Duplicación de componentes equivalentes (ALTA)
- StoreHeader (PDP) y CategoryHeaderNav (categoría) resuelven el mismo problema con markup/estilos distintos.
- Footer solo existe embebido en PDP; otras páginas no lo tienen.
- Announcement bar existe en PDP pero retorna contenedor vacío.
- Helpers duplicados:
  - esolveImageUrl en PDP page, ProductCard, CatalogWithFilters, categoría (variantes).
  - parseo de query params (getSingle, parsePositiveInt, parseOptionalNumber, parseList, hasActiveFilters) repetido en categoría y subcategoría.

### C. Inconsistencia de color/acento de marca (ALTA)
Se mezclan acentos sin sistema claro:
- Rojo marca PDP: #B31217 (botón compra, badge carrito).
- Rojo UI catálogo/card: g-red-600/700.
- Morado (patrón antiguo/dashboard): purple-500/600/700 en layout/header.tsx y cart/page.tsx.
- Negro sólido: CTA “Buscar” en hero categoría (#111111).
- Sidebar home activo: #BB080B.

**Riesgo:** identidad visual inconsistente (especialmente carrito y header dashboard usan morado, storefront usa rojo/negro).

### D. Tipografía y jerarquía no unificadas (ALTA)
- H1/Hero categoría: 	ext-[44px]... sm:text-[68px] lg:text-[92px].
- H1 PDP: 	ext-[34px] sm:text-[40px].
- H1 categoría/subcategoría antiguas: 	ext-2xl font-bold.
- H1 carrito: 	ext-lg lg:text-xl font-bold.
- Subtítulos/cuerpo mezclan 	ext-gray-500/600/700/800/900/950, slate-* (ProductCard) y tamaños arbitrarios.

No hay escala tipográfica común por tipo de página.

### E. Botones, inputs y radios con variantes divergentes (ALTA)
- Botón principal PDP: ounded-[10px] bg-[#B31217].
- Botón card: ounded-lg bg-red-600.
- Botón buscar categoría: ounded-full bg-[#111111].
- Botones carrito: ounded-xl bg-purple-600.
- Botones paginación/filtros: ounded-lg border-gray-300.
- Inputs: búsqueda home ounded-full + ocus:ring-purple-500; filtros ounded-lg + ocus:ring-gray-300; búsqueda categoría ounded-full + borde gris.
- Radios: mezcla ounded-lg, ounded-xl, ounded-[10px], ounded-full, ounded-2xl/3xl.

### F. Contenedores y paddings inconsistentes (MEDIA/ALTA)
- max-w-[1600px] px-6 lg:px-10 (categoría/subcategoría/catalogo).
- max-w-[1280px] px-4 sm:px-8 (PDP).
- Home: layout de dashboard con paneles y paddings propios (p-4 lg:p-6).
- Carrito: p-4 lg:p-6 sin contenedor max-width.
- Etiquetas: patrón distinto (no homologado al catálogo/categoría).

### G. Tarjetas de producto: componente único pero con deuda visual/funcional (MEDIA)
ProductCard.tsx es compartido (positivo), pero:
- mezcla slate y gray en texto/precio.
- recibe props no usadas (onWishlist/onQuickView/onBuyNow/index/backgroundColor) y define defaults no usados.
- resuelve imagen con NEXT_PUBLIC_CMS_URL interno mientras otras páginas pasan cmsBaseUrl ya resuelto (doble estrategia).
- CTA siempre “Agregar al carrito” pero el handler es opcional y en la mayoría de usos no está conectado.

### H. Inconsistencias de estado/placeholder (MEDIA)
- Carrito es una maqueta estática (skeleton/placeholder) con textos/estética antiguos (morado).
- Home/header/sidebar incluyen placeholders (placeholder-box, skeleton avatar, labels comentadas/ocultas) visibles en producción.
- CatalogWithFilters muestra “Cargando...” overlay y empty state propios; otras vistas tienen empty states distintos.

### I. Navegación y comportamiento no homogéneo (MEDIA)
- Home nav usa botones sin acción real (solo estado visual).
- Header de layout usa input de búsqueda no conectado.
- PDP y categoría tienen headers de navegación distintos (links distintos, estilos distintos).
- Subcategoría/categoría no comparten el mismo hero/cabecera pese a ser vistas de catálogo hermanas.

### J. Responsive con patrones mixtos (MEDIA)
- Home maneja mobile con sidebar overlay + bottom nav.
- PDP maneja mobile con CTA fijo inferior.
- Categoría/subcategoría dependen del layout de contenido pero no comparten shell móvil.
- Carrito usa layout simple responsive pero con componentes no funcionales.

Riesgo: experiencia móvil diferente por ruta (navegación, acceso a búsqueda/carrito/perfil).

### K. Deuda de encoding/texto (BAJA/MEDIA)
Se observan strings corruptos/mojibake en varios archivos (ej. “Librer��a”, “��?”, “Configuraci��n”, “Subcategor��as”, etc.). No rompe siempre la UI, pero degrada calidad y consistencia.

## 3) Componentes duplicados / candidatos a normalización

### Duplicados o solapados
- **Headers storefront:** pp/productos/[slug]/page.tsx (StoreHeader) vs pp/categorias/[slug]/page.tsx (CategoryHeaderNav).
- **Footers:** solo PDP (Footer inline). Falta patrón compartido.
- **Hero/cabecera catálogo:** categoría (nuevo) vs subcategoría (antiguo) vs etiquetas (otro formato).
- **Helpers:** esolveImageUrl y parsers de query params repetidos.

### Reutilizar / normalizar (sin rediseño)
- components/ProductCard.tsx (base común ya existente).
- components/catalog/* (base común para listados con filtros).
- components/ui/* (ampliar con primitives visuales: Button/Input/Badge/Container/PageHeader).
- Definir layout(s) storefront compartido para PDP/categoría/subcategoría/etiquetas.

## 4) Riesgos por área (si se corrige)

- **Layout global/home (ALTO):** la home funciona como dashboard; cambiar su shell puede afectar navegación móvil (bottom nav/sidebar/right sidebar).
- **PDP (MEDIO):** extraer header/footer inline a componentes compartidos puede romper spacing/CTA móvil si no se prueba.
- **Categoría/Subcategoría/Etiquetas (MEDIO):** unificar encabezados/filtros puede afectar parámetros URL y SEO visual (breadcrumbs/títulos). No cambiar URLs/SEO.
- **ProductCard (MEDIO):** es usado por catálogo, carruseles y etiquetas; cambios de estilos impactan múltiples vistas.
- **Carrito (BAJO/MEDIO):** hoy es placeholder; normalizar estilos es seguro, pero no debe simular funcionalidad real.
- **Globals (ALTO):** cambios en base Tailwind afectan toda la app; ya hubo un issue de scroll por h-full en body/html.

## 5) Priorización recomendada (Fase 2/3)

### P1 — Base visual y layout
1. Definir tokens/criterios (color acento, tipografía, radios, sombras, contenedores, focus states).
2. Crear layout storefront compartido (header/footer/container) y migrar PDP/categoría/subcategoría/etiquetas.
3. Mantener home dashboard como caso especial, pero alineando tokens (colores, botones, inputs).

### P2 — Componentes UI reutilizables
4. Normalizar Button, Input/Search, Badge, SectionHeader, EmptyState (pueden envolver estilos Tailwind; sin deps nuevas).
5. Unificar ProductCard y su API de imagen/acciones.

### P3 — Páginas de catálogo
6. Homologar subcategoría y etiquetas al patrón de categoría (cabecera + contenedor + estados).
7. Revisar CatalogWithFilters (desktop/mobile) para consistencia de controles.

### P4 — Limpieza y QA
8. Corregir mojibake/strings.
9. QA responsive (mobile/tablet/desktop) y regresión funcional.

## 6) Recomendaciones para Fase 2 (decisiones a validar)

- **Acento principal storefront:** usar rojo San Pablo (#B31217) como primario; negro para CTA secundarios/editoriales puntuales; eliminar morado en vistas storefront.
- **Contenedor estándar:** definir 2 contenedores: content (1280) y wide (1600) con regla por tipo de vista.
- **Escala tipográfica:** H1 hero, H1 página, H2 sección, H3 card, body, meta.
- **Radios:** elegir set único (ej. 8/12/16/full) y mapear por componente.
- **Patrón catálogo:** categoría/subcategoría/etiquetas con misma estructura base (cabecera + barra contextual + grid/filtros).
- **Home:** no rediseñar; solo alinear tokens y componentes compartidos.

## 7) Resumen ejecutivo

- **Inconsistencias identificadas:** 11 grupos (layout/shell, duplicación, color, tipografía, controles, contenedores, cards, estados, navegación, responsive, encoding).
- **Componentes que requieren normalización:** StoreHeader/CategoryHeaderNav, footer, headers de subcategoría/etiquetas/carrito, ProductCard, CatalogWithFilters/FilterSidebarContent, layout/header + home/* (tokens), botones/inputs ad hoc.
- **Problemas prioritarios (P1):** falta de layout storefront compartido; mezcla de acentos morado/rojo/negro; divergencia categoría vs subcategoría/etiquetas; duplicación de helpers.
- **Archivos más afectados (núcleo):** pp/globals.css, pp/layout.tsx, pp/page.tsx, pp/categorias/[slug]/page.tsx, pp/subcategorias/[slug]/page.tsx, pp/etiquetas/[slug]/page.tsx, pp/productos/[slug]/page.tsx, pp/cart/page.tsx, components/ProductCard.tsx, components/catalog/*, components/layout/*, components/home/*.
- **Siguiente paso recomendado:** aprobar este diagnóstico y definir en Fase 2 el sistema visual (tokens + reglas por componente/página) antes de tocar código.
