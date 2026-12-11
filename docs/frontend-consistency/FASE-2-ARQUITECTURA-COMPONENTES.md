# FASE 2 — Arquitectura de componentes (propuesta)

**Proyecto:** San Pablo Ecommerce  
**Base:** Fase 1 + `FASE-2-SISTEMA-VISUAL.md`  
**Modo:** diseño técnico (sin implementación).

## 1. Objetivo arquitectónico

- Reducir duplicación de shell/navegación.
- Separar **layout storefront** de **layout dashboard-home**.
- Normalizar componentes UI compartidos sin forzar que todas las páginas se vean iguales.
- Permitir migración por etapas y rollback simple.

## 2. Arquitectura de layouts propuesta

### 2.1 Layouts

| Layout | Uso | Estado |
|---|---|---|
| `RootLayout` (`app/layout.tsx`) | HTML/body, fuentes, metadata base | Mantener; ajustar solo tokens globales en Fase 3 |
| `StorefrontLayout` (nuevo, componente/composición) | PDP, categoría, subcategoría, etiquetas, carrito (y futuras páginas públicas) | Crear |
| `HomeDashboardLayout` (patrón actual) | Home (`/`) | Conservar composición; normalizar tokens |

> Nota: en App Router se puede implementar como wrapper de composición (no obligatorio crear route group en primera etapa) para minimizar riesgo.

### 2.2 Estructura `StorefrontLayout`

```
<StorefrontShell>
  <AnnouncementBar? />
  <StorefrontHeader variant="default|compact" />
  <main>{children}</main>
  <StorefrontFooter />
</StorefrontShell>
```

**Responsabilidades:**
- Header: logo, navegación principal, búsqueda (opcional por variante), acceso carrito/cuenta.
- Footer: enlaces, contacto/confianza, legal.
- Contenedor: `container-content` o `container-wide` por página.

### 2.3 Variantes de header (no un solo header visual rígido)

| Variante | Uso | Características |
|---|---|---|
| `default` | PDP, carrito, etiquetas | header blanco compacto, logo + nav + búsqueda/iconos |
| `catalogHero` | categoría/subcategoría | mismo header estructural, puede integrarse sobre/antes del hero editorial; mantiene identidad de página |
| `dashboard` (existente) | home | se conserva aparte por ahora |

**Decisión:** unificar **estructura y comportamiento** (StorefrontHeader), no imponer el mismo hero en todas las páginas.

## 3. Mapeo de componentes actuales -> propuestos

| Actual | Problema | Propuesto | Acción |
|---|---|---|---|
| `app/productos/[slug]/page.tsx` -> `StoreHeader` inline | Duplicado/no reutilizable | `components/storefront/StorefrontHeader.tsx` | Extraer |
| `app/categorias/[slug]/page.tsx` -> `CategoryHeaderNav` inline | Duplicado/no reutilizable | `StorefrontHeader` + `CategoryHero` | Reemplazar composición |
| `components/layout/header.tsx` | Estilo dashboard legacy (morado), search no conectado | `components/home/HomeHeader.tsx` (o mantener nombre) alineado a tokens | Normalizar / aclarar scope |
| `components/layout/sidebar.tsx` | Acoplado a home dashboard | Mantener en `home/` scope | Renombrar/ubicar cuando convenga |
| PDP `Footer` inline | Solo PDP | `components/storefront/StorefrontFooter.tsx` | Extraer |
| PDP `AnnouncementBar` inline | vacío/ad hoc | `components/storefront/AnnouncementBar.tsx` (opcional) | Extraer o retirar uso |
| Hero categoría inline | No reusable para subcategoría | `components/catalog/CatalogHero.tsx` | Extraer |
| Search strip categoría inline | Acoplado | `components/catalog/CatalogSearchBar.tsx` | Extraer |
| Botones/inputs ad hoc | estilos divergentes | `components/ui/button.tsx`, `input.tsx`, `search-input.tsx` | Crear primitives UI |
| Breadcrumbs inline | inconsistente | `components/ui/breadcrumbs.tsx` | Crear |
| Empty/loading states ad hoc | inconsistente | `components/ui/empty-state.tsx`, `skeletons` existentes | Normalizar |

## 4. Componentes compartidos (alcance)

### 4.1 Crear/normalizar (reutilizables)

- `components/storefront/StorefrontHeader.tsx`
- `components/storefront/StorefrontFooter.tsx`
- `components/storefront/StorefrontContainer.tsx` (o util class)
- `components/catalog/CatalogHero.tsx` (variant: `category` | `subcategory`)
- `components/catalog/CatalogToolbar.tsx` (conteo + ordenar + búsqueda contextual)
- `components/ui/button.tsx`
- `components/ui/input.tsx`
- `components/ui/badge.tsx`
- `components/ui/breadcrumbs.tsx`
- `components/ui/section-heading.tsx`
- `components/ui/empty-state.tsx`

### 4.2 Mantener particulares (con tokens)

- `components/home/*` (composición home)
- `components/product/ProductDetailGallery.tsx` (comportamiento PDP específico)
- `components/product/ProductDetailInfo.tsx`
- `components/product/ProductDetailTabs.tsx`
- `components/product/ProductTrustSection.tsx`
- `components/catalog/FilterSidebarContent.tsx` (lógica/UX específica catálogo; normalizar estilos)
- `app/cart/page.tsx` estructura (placeholder funcional futuro) solo normalización visual

### 4.3 No convertir a abstracción prematura

- No crear mega "PageHeader" único para home/PDP/categoría.
- No introducir librería UI externa.
- No abstraer ProductCard hasta definir API de acciones real.

## 5. Patrones por tipo de página

### Home (`/`)
- **Mantener:** sidebar + header dashboard + hero/banner + categorías + productos recomendados + sidebars móvil/desktop.
- **Normalizar:** tokens de color (quitar morado/focus), tipografía, paddings, botones/input búsqueda.
- **No tocar:** composición ni comportamiento de navegación actual (salvo bugs).

### Categoría (`/categorias/[slug]`)
- **Mantener:** hero editorial con imagen, título, descripción, búsqueda contextual.
- **Ajustar:** usar `CatalogHero` + `StorefrontHeader/Footer`; mantener altura moderada; breadcrumb opcional no dominante.
- **Catálogo:** `CatalogWithFilters` debajo.

### Subcategoría (`/subcategorias/[slug]`)
- **Reutilizar patrón categoría** (hero/cabecera) pero con jerarquía adaptada:
  - eyebrow: "Subcategoría"
  - título subcategoría
  - breadcrumb: Inicio / Categoría (si existe) / Subcategoría
  - imagen: usar imagen de categoría padre o fallback neutro (sin foto obligatoria distinta)
- **No:** dejar header simple antiguo.

### Etiquetas (`/etiquetas/[slug]`)
- **Encabezado compacto** (sin hero fotográfico):
  - breadcrumb Inicio / Etiquetas / {nombre}
  - H1 + conteo
  - barra de herramientas simple (orden opcional futuro)
- **Reutilizar:** StorefrontHeader/Footer, ProductCard, contenedor wide.
- **No:** foto hero innecesaria.

### PDP (`/productos/[slug]`)
- **Mantener estructura particular:** galería + info + trust + tabs + relacionados.
- **Reutilizar:** StorefrontHeader/Footer/Container/Breadcrumbs/Button.
- **No alterar:** lógica de compra, selección de imagen, datos mostrados.

### Carrito (`/cart`)
- **Mantener estructura y estado placeholder.**
- **Normalizar:** morado -> tokens marca/neutros, botones/inputs, header con StorefrontHeader o header simple alineado pero mismo sistema.

## 6. Normalización técnica (oportunidades)

### 6.1 Centralizar (alto valor)
- `lib/url/resolve-image-url.ts` (unificar `resolveImageUrl`).
- `lib/catalog/parse-catalog-search-params.ts` (parseo/validación query).
- `lib/format/currency.ts` (`formatCOP` único).
- Constantes de navegación (`navLinks`) compartidas para storefront.

### 6.2 Tokens en Tailwind/CSS (fase 3, controlado)
- Definir tokens CSS variables en `globals.css` (`--brand-primary`, `--surface`, etc.) y mapear en utilidades/clases.
- Evitar refactor masivo a `@apply`; preferir clases utilitarias consistentes.

### 6.3 Encoding/mojibake
- Línea separada (fase técnica). Inventariar strings afectados y corregir con encoding UTF-8 consistente.
- No mezclar con cambios visuales para facilitar revisión.

## 7. Dependencias entre cambios

1. **Tokens/decisiones visuales** -> prerequisito de primitives UI.
2. **Primitives UI** (`Button/Input/Breadcrumbs/Container`) -> headers/footer/heroes.
3. **Helpers compartidos** (`resolveImageUrl`, parsers) -> páginas catálogo/PDP/cards.
4. **StorefrontHeader/Footer** -> migración PDP/categoría/subcategoría/etiquetas/carrito.
5. **CatalogHero** -> categoría y subcategoría.
6. **ProductCard normalizada** (al final de P2/P3) -> validar en home, catálogo, etiquetas, recomendados.

## 8. Riesgos técnicos y mitigación

| Riesgo | Nivel | Mitigación |
|---|---|---|
| Regresión layout home dashboard | Alto | No mover home a storefront en primera iteración; solo tokens |
| Romper PDP (CTA móvil/spacing) | Medio | Extraer layout sin cambiar estructura interna; QA móvil/desktop |
| Cambios de query params en catálogo | Medio | Centralizar parser sin cambiar nombres de params |
| Inconsistencias por migración parcial | Medio | Migrar por rutas completas (categoría/subcategoría/etiquetas) |
| Regresión visual global por tokens | Alto | Cambios pequeños, build + revisión por ruta |
| Encoding al editar archivos | Medio | tocar archivos con UTF-8 y PR/lote separado |

## 9. Plan de implementación por etapas (para Fase 3)

### Etapa 0 — Preparación (sin cambio visual)
- Confirmar decisiones de Fase 2 (color primario, CTA negro, alcance home).
- Inventario de strings mojibake (solo listado).

### Etapa 1 — Base compartida
- Tokens CSS (variables) + utilidades mínimas.
- Primitives UI: Button/Input/Breadcrumbs/Container/EmptyState.
- Helpers: resolveImageUrl/format/parsers.

### Etapa 2 — Storefront shell
- Extraer `StorefrontHeader/Footer`.
- Migrar PDP a shell compartido (sin cambiar contenido PDP).

### Etapa 3 — Catálogo unificado
- Crear `CatalogHero` y migrar categoría.
- Migrar subcategoría al patrón categoría + breadcrumb.
- Migrar etiquetas a encabezado compacto (sin hero foto).

### Etapa 4 — Home y carrito (normalización)
- Alinear tokens home dashboard y cart (quitar morado legacy).
- Normalizar ProductCard (estilos/props/imagen).

### Etapa 5 — QA y limpieza
- TS/ESLint/build.
- Revisión responsive manual (mobile/tablet/desktop).
- Corrección mojibake en lote separado.

## 10. Criterios de aceptación (diseño)

- Un solo header/footer storefront reutilizable.
- Categoría/subcategoría comparten patrón; subcategoría conserva breadcrumb y jerarquía.
- Etiquetas compactas, sin foto hero.
- PDP mantiene estructura y experiencia de compra.
- Home conserva composición.
- Tokens definidos y mapeables a Tailwind/CSS actual.
- Plan ejecutable por etapas pequeñas.
