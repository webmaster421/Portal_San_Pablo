# FASE 2 — Sistema visual unificado (propuesta)

**Proyecto:** San Pablo Ecommerce  
**Base:** `docs/frontend-consistency/FASE-1-DIAGNOSTICO.md`  
**Modo:** diseño técnico (sin implementación).

## 1. Principios

- **No rediseño:** conservar composición y funcionalidad existentes.
- **Consistencia por tokens:** mismos colores, radios, tipografía, espaciado y estados en storefront.
- **Identidad San Pablo:** editorial, sobria, cálida, confiable; prioridad a legibilidad y producto.
- **Particularidad por contexto:** home/dashboard y PDP mantienen su estructura; catálogo (categoría/subcategoría/etiqueta) comparte patrón base.
- **Mobile first:** controles táctiles claros, sin overflow horizontal, jerarquía legible.

## 2. Sistema de color (tokens propuestos)

### 2.1 Análisis de estado actual
- Rojo marca ya usado en PDP/brand: `#B31217` (CTA principal, badge carrito).
- Rojo UI alterno: `bg-red-600/700` (ProductCard).
- Morado legacy/dashboard: `purple-500/600/700` (header dashboard, carrito).
- Negro editorial: CTA búsqueda categoría (`#111111`).
- Fondos: `gray-50`, `#f7f6f3`, `#fbfaf8`, `white`.
- Texto: mezcla `gray-900/950/slate-700`.

### 2.2 Recomendación (justificada)
Adoptar **rojo San Pablo `#B31217`** como acento primario de acción/identidad (ya presente en PDP y coherente con marca), con neutros cálidos editoriales. El morado queda fuera del storefront (legacy dashboard/carrito) salvo decisión explícita contraria.

| Token | Valor propuesto | Uso |
|---|---|---|
| `brand-primary` | `#B31217` | CTA principal, enlaces activos de marca, badges clave |
| `brand-primary-hover` | `#991014` | Hover CTA principal |
| `brand-primary-soft` | `#FCEBEC` | fondos suaves/avisos de marca (uso limitado) |
| `ink-900` | `#1A1A1A` | títulos principales |
| `ink-800` | `#2B2B2B` | texto principal fuerte |
| `ink-700` | `#4A4A4A` | texto cuerpo |
| `ink-500` | `#6B7280` | texto secundario/meta |
| `ink-400` | `#9CA3AF` | placeholder/iconos suaves |
| `surface` | `#FFFFFF` | tarjetas, header, paneles |
| `surface-muted` | `#F7F6F3` | fondo de página storefront |
| `surface-muted-2` | `#FAFAF8` | campos/áreas suaves |
| `border` | `#E7E5E4` | bordes por defecto |
| `border-strong` | `#D6D3D1` | inputs/hover |
| `focus` | `#B31217` con ring suave `rgba(179,18,23,0.16)` | foco accesible |
| `success` | `#1F7A4D` | éxito (reservado) |
| `warning` | `#B7791F` | advertencia (reservado) |
| `danger` | `#C81E1E` | error (validaciones) |

**Regla:** no introducir azul/morado como acento de storefront. Negro (`#111111`) solo para CTAs editoriales puntuales (ej. búsqueda hero categoría) si se aprueba; alternativa: usar `brand-primary`.

## 3. Tipografía

### 3.1 Familia
- Mantener stack actual del proyecto (`font-sans` Tailwind/Next). No cambiar familia en Fase 3 salvo que ya exista decisión de marca.
- Estilo: sans editorial, alto contraste en títulos, cuerpo legible.

### 3.2 Escala propuesta (desktop / mobile)
| Token | Desktop | Mobile | Peso | Line-height | Uso |
|---|---:|---:|---:|---:|---|
| `display-hero` | 72-88px | 42-48px | 600 | 0.95 | título hero categoría |
| `h1-page` | 40px | 32-34px | 600 | 1.1 | H1 PDP / páginas internas |
| `h2-section` | 30-32px | 24px | 600 | 1.2 | secciones catálogo |
| `h3-card` | 16-18px | 15-16px | 600 | 1.35 | tarjetas/títulos bloques |
| `body` | 15-16px | 15px | 400 | 1.7 | texto principal |
| `body-sm` | 14px | 14px | 400/500 | 1.6 | meta/soporte |
| `caption` | 12px | 12px | 500 | 1.4 | labels/eyebrows |

**Notas:** PDP mantiene su H1 grande; categoría mantiene display hero. No forzar mismo tamaño entre hero y PDP.

## 4. Espaciado, layout y forma

### 4.1 Contenedores
| Token | Valor | Uso |
|---|---:|---|
| `container-wide` | `max-w-[1600px]` | catálogo/categoría/subcategoría (grids amplios) |
| `container-content` | `max-w-[1280px]` | PDP, contenido editorial, footer |
| `container-narrow` | `max-w-[768px]` | carrito/checkout/formularios (futuro) |

Padding horizontal estándar: `px-4 sm:px-6 lg:px-10` (wide) / `px-4 sm:px-6 lg:px-8` (content).

### 4.2 Espaciado (escala)
Usar escala Tailwind existente: 4, 8, 12, 16, 24, 32, 48, 64.
- Sección vertical: `py-10/12` desktop, `py-8` mobile.
- Gap grid catálogo: `gap-4 sm:gap-6`.
- Card padding: `p-4`.
- Form field gap: `gap-3/4`.

### 4.3 Radios
| Token | Valor | Uso |
|---|---:|---|
| `radius-sm` | `8px` (`rounded-lg`) | inputs pequeños, chips |
| `radius-md` | `10px` (`rounded-[10px]`) | botones estándar, cards |
| `radius-lg` | `16px` (`rounded-2xl`) | paneles |
| `radius-pill` | `9999px` | pills/búsquedas editoriales |

**Normalización:** evitar mezcla arbitraria; PDP y cards pasan a 10px; búsqueda hero puede mantener pill.

### 4.4 Sombras
- `shadow-none` por defecto.
- `shadow-soft`: `0 1px 2px rgba(0,0,0,0.04)` para cards/paneles.
- `shadow-overlay`: solo drawers/modals.

## 5. Componentes (criterios visuales)

### Botones
- **Primario:** fondo `brand-primary`, texto blanco, hover `brand-primary-hover`, radius-md, altura 48px.
- **Secundario:** fondo blanco, borde `border`, texto `ink-800`.
- **Terciario/link:** texto `ink-700`, hover underline/`ink-900`.
- **Icon button:** 40x40, rounded-full, hover `surface-muted`.
- Estados: disabled 50% opacidad + cursor-not-allowed; focus ring visible.

### Inputs / búsqueda
- Altura 48px, borde `border`, fondo `surface` o `surface-muted-2`.
- Focus: borde `ink-400` + ring marca suave.
- Búsqueda con icono izquierdo; placeholder `ink-400`.

### Cards de producto
- Superficie blanca, borde sutil, radio md, imagen con fondo blanco/contain.
- Título 1 línea, meta secundaria, precio visible, CTA consistente.
- Hover: leve elevación o cambio de borde (no agresivo).

### Badges
- Pill o radius-sm, colores semánticos suaves.

### Breadcrumbs
- Texto `body-sm`, separador `/`, último ítem `ink-800`, anteriores `ink-500`.

### Paginación
- Botones secundarios; página activa `ink-900` sólido.

### Estados
- Cargando: skeleton neutro.
- Vacío: icono/ilustración opcional simple + mensaje + CTA.
- Error: mensaje claro + retry.

## 6. Responsive

| Breakpoint | Comportamiento |
|---|---|
| Mobile `<640px` | 1 columna contenido, grids 2 cols para cards cuando aplique, búsqueda full-width, CTA táctil 48px |
| Tablet `640-1023px` | 2-3 cols cards, filtros drawer |
| Desktop `>=1024px` | layout completo; filtros laterales en catálogo |

Reglas: sin scroll horizontal; imágenes `object-contain/cover` según contexto; sticky nav solo donde aporta.

## 7. Decisiones que requieren aprobación

1. **Acento primario:** confirmar `#B31217` como único primario storefront (reemplaza morado en carrito/header legacy).
2. **CTA editorial negro:** mantener negro solo para búsqueda hero categoría o unificar a `brand-primary`.
3. **Home dashboard:** mantener layout actual pero alinear tokens (sin rediseño) vs. migrar a shell storefront en fase posterior.
4. **Contenedor PDP:** mantener `1280` (recomendado) o unificar a `1600`.
5. **Encoding/mojibake:** tratar en línea separada (fase técnica) para no mezclar con UI.
