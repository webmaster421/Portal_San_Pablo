# SEO FASE 0 - Diagnostico (solo lectura)

**Proyecto:** San Pablo  
**Fecha:** 2026-12-10  
**Modo:** Diagnostico (sin cambios en codigo, configuracion, DB ni infraestructura)  
**Fuentes:** crawl publico de https://sanpablo.co (robots/sitemap/paginas muestra), inspeccion read-only de `C:\dev\SanPablo\apps\web`, `apps\api`, `apps\cms`

## Resumen ejecutivo

- Se confirmo un unico sitemap XML publico: `https://sanpablo.co/sitemap.xml` (HTTP 200). No se encontraron `sitemap_index.xml` ni variantes comunes (`robots.txt` no declara sitemap).
- El sitemap contiene **10,440 URLs** (`<loc>`), cifra consistente con la referencia operativa de ~10,436. **No debe tomarse como inventario total real** porque el sitemap es incompleto/desactualizado para varias secciones visibles del sitio.
- Composicion del sitemap (conteo por patron):
  - 7,506 productos (`/libreria/producto/...`)
  - 2,492 "otras" URLs (desglosadas abajo)
  - 336 eventos (`/eventos/...`)
  - 86 categorias (`/libreria/categoria/...`)
  - 18 URLs malformadas (`sanpablo.coNone`)
  - 1 URL de autor (`/libreria/autor/`)
  - 1 URL de blog (`/blog-san-pablo/?p=2223`)
- Desglose de "otras" (2,492): 1,419 Pan de la Palabra diario (`/publicaciones-periodicas/pan-de-la-palabra/YYYY-MM-DD/`), 754 otras publicaciones periodicas, 295 otras (home, libreria, campanas, mundonuevo, rp-*, etc.), 15 servicios, 5 ayuda, 4 editorial.
- El sitio legacy expone secciones adicionales no representadas adecuadamente en sitemap: autores (paginacion observada hasta pagina 335 en UI), blog (enlace de menu anomalo), landings comerciales (`/novedades/`, `/promociones/`, `/joyeria/`, `/periodicos/`, `/pandelapalabra/`), ayuda/editorial, ubicacion, login/registro/carrito/busqueda.
- El nuevo storefront (`apps/web`, Next.js App Router) solo implementa: `/`, `/cart`, `/categorias/[slug]`, `/subcategorias/[slug]`, `/etiquetas/[slug]`, `/productos/[slug]`, `robots.ts`, `sitemap.ts`. No hay rutas para autores, eventos/blog, publicaciones periodicas, paginas informativas, busqueda, cuenta, promos/landings legacy.
- Riesgo principal de migracion: **cambio masivo de estructura de URLs** (ej. producto legacy `/libreria/producto/{categoria}/{slug}/` vs nuevo `/productos/{slug}`) + **ausencia de equivalentes** para contenido editorial/periodico/institucional. Sin tabla de redirecciones 301 validada y estrategia de conservacion/proxy, habra perdida de trafico organico y 404 masivos.

## Estado del sitio actual (legacy, observado)

### Hallazgos confirmados
- `robots.txt` publico: permite todo (`User-agent: *`) y solo deshabilita `/perfil`, `/busqueda`, `/media`, `/static`. No referencia sitemap.
- `sitemap.xml`: unico sitemap hallado. Usa URLs `http://` (no `https://`) en casi todas las entradas; incluye entradas malformadas (`sanpablo.coNone`) y una URL de categoria corrupta (URL anidada).
- Navegacion/estructura visible en home y paginas muestra:
  - Catalogo/comercio: `/libreria/`, `/libreria/producto/{categoria}/{producto}/`, `/libreria/categoria/{slug}`, `/libreria/autores/{slug}`, `/libreria/novedades/?page=N`, `/libreria/carrito/`, `/libreria/ubicacion/`.
  - Landings top-level: `/autores/`, `/novedades/`, `/joyeria/`, `/promociones/`, `/biblias/`, `/periodicos/`, `/pandelapalabra/`, `/libros/`, `/ebooks/`, `/articulos-religiosos/`.
  - Editorial/soporte: `/editorial/quienes-somos/`, `/ayuda/faq/`, `/ayuda/politica-de-seguridad/`, `/ayuda/contactenos/`.
  - Cuenta/busqueda: `/login/`, `/register/`, `/busqueda/`.
  - Contenido: `/eventos/{slug}/`, `/publicaciones-periodicas/pan-de-la-palabra/{fecha}/`, `/publicaciones-periodicas/...`.
  - Otras rutas en sitemap: `/servicios/*`, `/campanas/*`, `/mundonuevo/*`, `/rp-*`, `/filbo/`, `/destacados/*`, `/escuelayoutubers/`.
- Muestreo HTTP (2026-12-10): 200 en home, libreria, categoria, producto, autor, evento, pan-de-la-palabra(fecha), periodicos, pandelapalabra, faq, quienes-somos, novedades, promociones, joyeria, busqueda, ubicacion, `/sanpablo.co/blog-sanpablo/`. 404 en `/blog-sanpablo/`.
- Hallazgo tecnico relevante: el menu enlaza "Blog" a `/sanpablo.co/blog-sanpablo/` (ruta anomala con dominio duplicado en path); responde 200, mientras `/blog-sanpablo/` responde 404.

### Hipotesis / pendientes de confirmar
- El sitemap no incluye la mayoria de autores, paginas informativas y landings top-level; el universo real de URLs indexables puede ser mayor que 10,440.
- Los patrones `/rp-*`, `/campanas/*`, `/mundonuevo/*` y algunas `/publicaciones-periodicas/*` pueden tener trafico/valor SEO bajo o residual (requiere GSC).
- Existen activos media bajo `/media/` y `/media/filer_public/` referenciados por paginas; no se inventario su indexacion externa.

## Estado del nuevo storefront (repositorio, observado)

### Rutas implementadas (apps/web/app)
- `/` (home)
- `/cart`
- `/categorias/[slug]`
- `/subcategorias/[slug]`
- `/etiquetas/[slug]`
- `/productos/[slug]`
- `robots.ts` (permite `/` y `/_next/static/`, declara sitemap y host)
- `sitemap.ts` (genera URLs para home, categorias, subcategorias, productos, etiquetas desde API)

### Capacidades observadas
- SEO tecnico basico presente en storefront: `metadata`/canonical/OpenGraph/Twitter en producto y categoria; sitemap dinamico; robots dinamico.
- Modelo de catalogo soportado por API/CMS: `Product`, `Category`, `Subcategory`, `Tag`, `Banner`, `Media` (colecciones CMS). Productos con `slug`, `categoryId`, `subcategoryId`, tags, etc.
- API expone endpoints de productos/categorias/subcategorias/tags (lectura por slug/id y listados).

### Brechas / limitaciones frente al legado
- No existen rutas/paginas para: autores, blog, eventos, pan-de-la-palabra/publicaciones periodicas, paginas editoriales/ayuda, ubicacion, periodicos/pandelapalabra/promociones/joyeria/libros/ebooks/articulos-religiosos como landings legacy, login/register/perfil, busqueda.
- No hay modelo CMS/API para autores como entidad navegable (solo `author` string en producto).
- No hay modelo CMS/API para contenido editorial (blog/eventos/paginas informativas/publicaciones diarias).
- Estructura URL incompatible con legado:
  - Legacy producto: `/libreria/producto/{categoria}/{producto}/`
  - Nuevo: `/productos/{slug}`
  - Legacy categoria: `/libreria/categoria/{slug}`
  - Nuevo: `/categorias/{slug}`
  - Legacy etiquetas: `/libreria/etiquetas/{slug}/`
  - Nuevo: `/etiquetas/{slug}`
- No se observaron redirecciones 301, rewrites ni middleware de migracion en `apps/web`.

## Hallazgos y riesgos (priorizados)

1. **Critico - Perdida masiva por cambio de URL de productos (7,506 en sitemap).** Sin 301 1:1 producto->producto se perdera autoridad y trafico.
2. **Critico - Contenido sin equivalente (eventos 336, pan-de-la-palabra 1,419, otras publicaciones 754, servicios/editorial/ayuda/campanas/mundonuevo).** Responderan 404 si se apaga legado sin proxy/migracion.
3. **Alto - Autores sin modelo/ruta en nuevo stack.** 335 paginas de listado observadas en sitio; solo 1 en sitemap (sitemap incompleto).
4. **Alto - Landings comerciales top-level sin equivalente** (`/novedades`, `/periodicos`, `/pandelapalabra`, `/promociones`, `/joyeria`, `/ebooks`, `/libros`, `/biblias`, `/articulos-religiosos`) con enlaces desde menu principal.
5. **Alto - Sitemap legacy defectuoso** (http, 18 URLs `None`, 1 URL de categoria corrupta, cobertura incompleta). No usar como unica fuente de verdad.
6. **Alto - Inconsistencia blog** (`/sanpablo.co/blog-sanpablo/` 200 vs `/blog-sanpablo/` 404). Riesgo de canonicalizacion/enlaces rotos.
7. **Medio - Colision de rutas funcionales** (`/libreria/carrito` -> `/cart`; login/register/perfil/busqueda sin equivalente).
8. **Medio - Activos media legacy (`/media/*`)** podrian quedar hu�rfanos; riesgo de imagenes rotas en SERP o enlaces externos.
9. **Medio - Paginas de filtros/busqueda/paginacion** (`/busqueda`, `?page=`) podrian generar crawl waste si se migran sin politica.
10. **Operacional - Dependencia de datos para mapeo 1:1.** Se requiere export de slugs/IDs/URLs legacy y nuevos (DB/CMS/API) para no inventar redirecciones.

## Recomendaciones de siguiente paso (sin ejecutar cambios)

- Extraer inventario completo real desde fuente legacy (DB/crawl completo) y no solo sitemap.
- Exportar catalogo nuevo (productos/categorias/subcategorias/tags) con slugs para cruce 1:1.
- Obtener acceso a Google Search Console (rendimiento, indexacion, enlaces, sitemaps) para priorizar por impacto real.
- Definir estrategia por seccion: migrar, redirigir 301 (solo equivalencia real), proxy legado, o retirar (404/410) con aprobacion.
- Aprobar matriz de migracion antes de implementar cualquier redirect/cambio infra.
