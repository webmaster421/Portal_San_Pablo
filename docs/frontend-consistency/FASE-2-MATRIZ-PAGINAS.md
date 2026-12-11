# FASE 2 — Matriz por páginas y componentes (propuesta)

**Proyecto:** San Pablo Ecommerce  
**Modo:** diseño técnico (sin implementación).

## 1. Matriz por página

| Página | Estado actual | Debe conservar | Debe normalizar | Patrón propuesto |
|---|---|---|---|---|
| Home (`/`) | Dashboard con sidebar/header/bottom nav/right sidebar | Composición y secciones | Colores (quitar morado), tipografía, inputs, espaciados, estados | HomeDashboardLayout (tokens unificados) |
| Categoría (`/categorias/[slug]`) | Hero editorial nuevo + nav propia + search strip + catálogo | Hero con foto, búsqueda contextual, grid catálogo | Header/footer compartidos, tokens, breadcrumbs/toolbar consistentes | Storefront + CatalogHero(category) + CatalogWithFilters |
| Subcategoría (`/subcategorias/[slug]`) | Header simple antiguo + catálogo | Relación con categoría, filtros/listado | Hero/cabecera alineada a categoría, breadcrumb, tokens | Storefront + CatalogHero(subcategory) + breadcrumb + CatalogWithFilters |
| Etiquetas (`/etiquetas/[slug]`) | Header simple + grid ProductCard + paginación propia | Listado por etiqueta y paginación | Encabezado compacto, contenedor, tipografía, paginación/estados | Storefront + CompactPageHeader + ProductGrid/Pagination |
| PDP (`/productos/[slug]`) | Storefront custom inline (header/footer/CTA móvil) | Estructura de compra, galería, tabs, trust | Extraer shell compartido, tokens de botones/breadcrumbs/contenedor | Storefront + PDP layout específico |
| Carrito (`/cart`) | Placeholder estático con morado | Estructura/flujo base y ruta | Colores, botones, inputs, tipografía, contenedor | Storefront + Cart layout (estructura actual) |

## 2. Matriz de componentes (actual -> acción)

| Componente actual | Ubicación | Reutilizable | Acción Fase 3 | Riesgo |
|---|---|---|---|---|
| `StoreHeader` inline | `app/productos/[slug]/page.tsx` | Sí | Extraer a `StorefrontHeader` | Medio |
| `CategoryHeaderNav` inline | `app/categorias/[slug]/page.tsx` | Sí (parcial) | Absorber en `StorefrontHeader`/hero | Medio |
| `Footer` inline | `app/productos/[slug]/page.tsx` | Sí | Extraer a `StorefrontFooter` | Bajo |
| `AnnouncementBar` inline | `app/productos/[slug]/page.tsx` | Sí | Extraer o eliminar si vacío | Bajo |
| `Header` dashboard | `components/layout/header.tsx` | Parcial (solo home) | Normalizar tokens/scope | Medio |
| `Sidebar` dashboard | `components/layout/sidebar.tsx` | Parcial (solo home) | Mantener, normalizar tokens | Medio |
| `ProductCard` | `components/ProductCard.tsx` | Sí | Normalizar props/estilos/API imagen | Medio/Alto |
| `CatalogWithFilters` | `components/catalog/CatalogWithFilters.tsx` | Sí | Normalizar UI (no lógica URL) | Medio |
| `FilterSidebarContent` | `components/catalog/FilterSidebarContent.tsx` | Sí | Normalizar controles/estados | Medio |
| `RecommendedProductsCarousel` | `components/catalog/RecommendedProductsCarousel.tsx` | Sí | Alinear tokens/botones/cards | Bajo |
| `Home*` components | `components/home/*` | Parcial | Solo tokens/consistencia | Medio |
| `ProductDetail*` | `components/product/*` | Sí (PDP) | Normalizar tokens; no cambiar UX | Bajo/Medio |
| `ui/placeholder`/skeletons/icons | `components/ui/*` | Sí | Extender con primitives | Bajo |
| Helpers `resolveImageUrl` | PDP/Card/Catalog/Categoría | Sí | Centralizar en `lib/` | Medio |
| Parsers query catálogo | categoría/subcategoría | Sí | Centralizar en `lib/` | Medio |

## 3. Matriz de estilos/tokens a normalizar

| Área | Inconsistencia actual | Token/Regla propuesta |
|---|---|---|
| Acento | morado + rojo + negro mezclados | `brand-primary=#B31217` (primario) |
| Fondos | `gray-50`, `#f7f6f3`, `#fbfaf8` | `surface-muted=#F7F6F3`, `surface=#FFFFFF` |
| Texto | gray/slate mezclado | `ink-900/700/500` |
| Radios | 8/10/12/full mezclados | set: 8/10/16/full |
| Contenedores | 1600 y 1280 mezclados | wide=1600, content=1280 |
| Focus | purple/gray mixto | ring marca suave + borde neutro |
| Botones | 3-4 estilos | primary/secondary/tertiary/icon |

## 4. Archivos que eventualmente deberán modificarse (Fase 3)

### Base / tokens
- `apps/web/app/globals.css`
- `apps/web/app/layout.tsx` (solo si se ajusta clase/body base)

### Layout/storefront compartido
- `apps/web/app/productos/[slug]/page.tsx` (extraer header/footer; mantener PDP)
- `apps/web/app/categorias/[slug]/page.tsx`
- `apps/web/app/subcategorias/[slug]/page.tsx`
- `apps/web/app/etiquetas/[slug]/page.tsx`
- `apps/web/app/cart/page.tsx`
- `apps/web/components/storefront/*` (nuevos)

### Componentes UI y catálogo
- `apps/web/components/ProductCard.tsx`
- `apps/web/components/catalog/CatalogWithFilters.tsx`
- `apps/web/components/catalog/FilterSidebarContent.tsx`
- `apps/web/components/catalog/RecommendedProductsCarousel.tsx`
- `apps/web/components/ui/*` (nuevos primitives)

### Home (alineación tokens, no rediseño)
- `apps/web/components/layout/header.tsx`
- `apps/web/components/layout/sidebar.tsx`
- `apps/web/components/home/*`
- `apps/web/app/page.tsx`

### Helpers (normalización técnica)
- `apps/web/lib/*` (nuevos helpers para image/url/format/catalog params)
- Archivos consumidores de helpers duplicados (páginas/componentes listados)

## 5. Dependencias entre cambios (orden recomendado)

1. **Tokens** (`globals.css` + decisiones)  
2. **Primitives UI** (Button/Input/Breadcrumbs/Container)  
3. **Helpers compartidos** (image/params/format)  
4. **StorefrontHeader/Footer**  
5. **PDP migración a shell** (validar patrón base)  
6. **Categoría/Subcategoría hero compartido**  
7. **Etiquetas encabezado compacto**  
8. **Carrito normalización visual**  
9. **Home tokens + ProductCard ajuste final**  
10. **QA responsive + mojibake (lote separado)**

## 6. Riesgos técnicos por cambio

| Cambio | Riesgo | Control |
|---|---|---|
| Tokens globales en `globals.css` | Alto (afecta todo) | cambio mínimo, revisión por rutas clave |
| Extraer header/footer PDP | Medio | snapshot manual antes/después, mantener markup principal |
| Unificar categoría/subcategoría | Medio | preservar URLs/params y filtros |
| Normalizar ProductCard | Medio/Alto | validar home/carrusel/categoría/etiquetas |
| Centralizar parsers URL | Medio | no cambiar nombres/semántica de params |
| Ajuste home dashboard | Medio | no rediseñar; solo tokens |
| Corrección mojibake | Medio | lote independiente, encoding UTF-8 |

## 7. Plan de implementación por etapas (Fase 3 propuesta)

### E1. Fundaciones (bajo riesgo funcional)
- Tokens CSS y primitives UI.
- Helpers compartidos sin cambiar comportamiento.

### E2. Shell storefront
- Crear `StorefrontHeader/Footer/Container`.
- Migrar PDP primero.

### E3. Catálogo
- Migrar categoría a componentes compartidos.
- Migrar subcategoría al mismo patrón + breadcrumb.
- Migrar etiquetas a encabezado compacto.

### E4. Home + carrito
- Alinear tokens visuales (morado -> sistema definido).
- Ajustes responsive menores.

### E5. QA / cierre
- `tsc`, `eslint`, `build` en `apps/web`.
- Verificación manual responsive (mobile/tablet/desktop).
- Validar rutas: `/`, `/categorias/[slug]`, `/subcategorias/[slug]`, `/etiquetas/[slug]`, `/productos/[slug]`, `/cart`.
- Lote separado: mojibake.

## 8. Validación requerida antes de Fase 3

Aprobar explícitamente:
- Color primario final (`#B31217` recomendado).
- Tratamiento del CTA negro de categoría (mantener o unificar).
- Alcance de home (solo tokens en Fase 3).
- Estrategia de subcategoría (hero compartido con breadcrumb, sin foto obligatoria).
- Estrategia de etiquetas (compacto, sin hero foto).
- Ejecución de mojibake como lote separado.