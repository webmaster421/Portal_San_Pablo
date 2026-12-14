# FASE 3.1 — Implementación: Tokens visuales + Primitives UI

**Fecha:** 2026-12-11  
**Alcance:** Etapa 1 (únicamente tokens + primitives UI)  
**Estado:** Implementado (sin migración de páginas/layouts)

## 1. Resumen de alcance

Se implementó la primera etapa aprobada:
- Centralización de tokens visuales en `apps/web/app/globals.css` (Tailwind CSS 4, `@theme` + variables CSS).
- Creación/normalización base de primitives UI reutilizables (`Button`, `Input`, `Badge`, `Breadcrumbs`, `EmptyState`).
- Exportación de primitives en el índice UI.

No se migraron páginas ni headers. No se tocaron APIs, backend, rutas, SEO, catálogo ni se corrigió mojibake.

## 2. Archivos modificados / creados

### Modificados
- `apps/web/app/globals.css` (tokens + base styles + compatibilidad legacy)
- `apps/web/components/ui/index.ts` (exports de primitives)

### Creados
- `apps/web/lib/cn.ts` (helper mínimo de clases, sin dependencias)
- `apps/web/components/ui/button.tsx`
- `apps/web/components/ui/input.tsx`
- `apps/web/components/ui/badge.tsx`
- `apps/web/components/ui/breadcrumbs.tsx`
- `apps/web/components/ui/empty-state.tsx`

## 3. Tokens implementados (`globals.css`)

### Marca
- `brand-primary`: `#B31217` (aprobado)
- `brand-primary-hover`: `#991014`
- `brand-primary-active`: `#7F0E12`
- `brand-primary-soft`: `#FCEBEC`

### Neutros / texto
- `ink-900` `#1A1A1A`
- `ink-800` `#2B2B2B`
- `ink-700` `#4A4A4A`
- `ink-500` `#6B7280`
- `ink-400` `#9CA3AF`

### Superficies / bordes
- `surface` `#FFFFFF`
- `surface-muted` `#F7F6F3` (fondo aprobado)
- `surface-muted-2` `#FAFAF8`
- `border` `#E7E5E4`
- `border-strong` `#D6D3D1`

### Semánticos
- `success` `#1F7A4D`
- `warning` `#B7791F`
- `danger` `#C81E1E`

### Forma / elevación
- Radios: `sm=8px`, `md=10px`, `lg=16px`, `pill=9999px`
- Sombras: `shadow-soft`, `shadow-overlay`
- Focus ring: `--focus-ring` (`rgba(179,18,23,0.16)`)

### Tipografía (tokens base)
- `display-hero` (clamp)
- `h1-page` (clamp)
- `h2-section` (clamp)
- `h3-card`, `body`, `body-sm`, `caption`

### Implementación técnica
- Definidos en `@theme` (Tailwind CSS 4) para generar utilidades (`bg-brand-primary`, `text-ink-900`, etc.).
- Definidos también en `:root` como variables CSS nativas para uso directo.
- `body` actualizado a tokens (`bg-surface-muted`, `text-ink-800`) manteniendo `min-h-screen` y `overflow-x-hidden`.
- Se agregó `:focus-visible` global consistente (outline marca) para elementos interactivos nativos.

## 4. Componentes normalizados (primitives)

### `Button` (`components/ui/button.tsx`)
- Variantes: `primary`, `secondary`, `tertiary`, `ghost`, `danger`
- Tamaños: `sm`, `md`, `lg`, `icon`
- Soporta `fullWidth`, `className`, props nativas de `<button>`
- Estados: hover/active/disabled/focus-visible con tokens de marca
- Exporta también `buttonClasses()` para casos donde se necesite estilo de botón en otro elemento (uso futuro, sin migración ahora)

### `Input` (`components/ui/input.tsx`)
- Input base con tokens (`surface`, `border`, `ink`)
- Estados: hover, focus-visible (ring marca), disabled, `hasError`

### `Badge` (`components/ui/badge.tsx`)
- Variantes: `neutral`, `brand`, `success`, `warning`, `danger`
- Usa `brand-primary-soft` para variante de marca

### `Breadcrumbs` (`components/ui/breadcrumbs.tsx`)
- Navegación accesible (`aria-label`, `aria-current`)
- Items con `label`, `href`, `current`
- Separador configurable (default `/`)
- Estilos neutrales consistentes con tokens

### `EmptyState` (`components/ui/empty-state.tsx`)
- Props: `title`, `description`, `icon`, `action`
- Contenedor neutro reutilizable para estados vacíos (sin acoplar a páginas)

## 5. Decisiones técnicas

- **No se crearon duplicados:** no existían primitives `Button/Input/Badge/Breadcrumbs/EmptyState` en `components/ui`; se crearon como base normalizada.
- **Sin dependencias nuevas:** se agregó `lib/cn.ts` local en lugar de instalar `clsx/tailwind-merge`.
- **Compatibilidad Tailwind 4:** tokens registrados en `@theme` (CSS-first).
- **Compatibilidad legacy:** se conservaron clases `.sidebar`, `.sidebar-hidden`, `.main-wrapper`, `.main-content` (home dashboard actual).
- **Sin cambios de estructura/funcionalidad:** no se importaron estas primitives en páginas todavía (evita regresión y respeta alcance).

## 6. Validaciones ejecutadas

### TypeScript (`apps/web`)
- Comando: `pnpm -C C:\dev\SanPablo\apps\web exec tsc --noEmit`
- Resultado: **OK** (sin errores)

### ESLint (`apps/web`)
- Comando: `pnpm -C C:\dev\SanPablo\apps\web lint`
- Resultado: **FALLÓ por entorno/dependencia (no por cambios de esta etapa)**
- Error: `Cannot find module 'eslint-plugin-import'` desde `eslint-config-next` en `node_modules` del workspace.
- No se modificó configuración ESLint ni dependencias.

### Build de producción (`apps/web`)
- Comando: `pnpm -C C:\dev\SanPablo\apps\web build`
- Resultado: **Compilación OK / prerender falló por entorno**
  - `Compiled successfully`
  - `Finished TypeScript`
  - Fallo en prerender de `/robots.txt` por: `NEXT_PUBLIC_SITE_URL no está definida...` (`lib/site.ts`), validación existente del proyecto.
- No se tocó `lib/site.ts`, `robots`, `sitemap` ni configuración SEO.

## 7. Errores encontrados (no causados por esta etapa)

1. **ESLint no ejecutable en entorno actual** por dependencia faltante (`eslint-plugin-import`) en instalación workspace.
2. **Build prerender bloqueado** por falta de `NEXT_PUBLIC_SITE_URL` en entorno de build (regla existente para robots/sitemap/canonicals).

## 8. Riesgos / regresiones visuales potenciales

- `body` ahora usa `bg-surface-muted` y `text-ink-800` (cambio global de base visual): puede alterar ligeramente contraste/fondo en páginas que asumían `gray-50/gray-900`.
- `:focus-visible` global agrega outline de marca en elementos interactivos nativos: mejora accesibilidad/consistencia, pero puede verse diferente junto a componentes que ya aplican `ring` personalizado.
- Los tokens `--color-border` / `border` en `@theme` pueden influir en utilidades de borde si se usan clases semánticas futuras; páginas actuales siguen usando clases explícitas (`border-gray-200`, etc.).
- No se realizó inspección visual real en navegador en esta etapa (solo validaciones de compilación/TS).

## 9. Pendientes para siguiente etapa (si se aprueba)

- Etapa 3.2 propuesta: crear/migrar `StorefrontLayout` (Header/Footer/Container) empezando por PDP, usando tokens y primitives.
- Normalizar gradualmente botones/inputs/breadcrumbs existentes en páginas al nuevo sistema.
- Corregir mojibake en etapa técnica separada (aprobado). 
- Resolver entorno (ESLint dependency / `NEXT_PUBLIC_SITE_URL` para build completo de prerender) para validación CI/local completa.
