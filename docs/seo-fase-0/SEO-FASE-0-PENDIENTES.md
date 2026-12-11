# SEO FASE 0 - Pendientes y decisiones

**Fecha:** 2026-12-10  
**Estado:** Diagnostico completado (solo lectura). Sin cambios aplicados.

## Informacion faltante (bloquea precision de migracion)

1. **Google Search Console (propiedad sanpablo.co)**
   - Rendimiento 16 meses: clics, impresiones, CTR, posicion media por pagina y por consulta.
   - Paginas top (organico) y paginas con enlaces externos.
   - Cobertura/indexacion y motivos de exclusion.
   - Sitemaps enviados y errores.
   - Rendimiento por dispositivo (movil/escritorio) y Core Web Vitals.
   - *Limitacion actual:* no hay acceso GSC en esta corrida; no se estiman trafico ni posiciones.

2. **Inventario real del sitio legacy (fuente de verdad)**
   - Export de base de datos/CMs legacy de: productos, categorias, autores, eventos/blog, publicaciones periodicas, paginas informativas, campanas, servicios.
   - Campos minimos: URL canonica, slug, tipo, estado (publicado/activo), fecha actualizacion, categoria/autor asociado, redirecciones existentes.
   - Crawl completo del dominio (incluyendo URLs no presentes en sitemap) con codigo HTTP, canonicals, meta robots, title, H1.

3. **Inventario del nuevo catalogo (para mapeo 1:1)**
   - Export de productos/categorias/subcategorias/tags desde API/DB nueva (slug, id, nombre, activo, URL final).
   - Confirmacion de reglas de slug (normalizacion, unicidad, cambios historicos).

4. **Datos de medios y archivos**
   - Listado de URLs `/media/` indexadas o con enlaces externos (GSC + logs + crawl).
   - Definicion de almacenamiento futuro de imagenes/documentos (mantener dominio/ruta, CDN nueva, o proxy).

5. **Mapa de negocio/contenido vigente**
   - Que secciones legacy siguen vigentes: blog/eventos, Pan de la Palabra diario, campanas historicas, Mundo Nuevo, servicios, joyeria, ebooks, periodicos/suscripciones.
   - Responsable de aprobacion SEO/negocio/tecnico.

## Decisiones que requieren aprobacion

- **Productos (7,506 en sitemap):** aprobar tabla 1:1 `URL legacy -> /productos/{slug}` solo cuando se verifique slug/SKU. No usar redireccion por aproximacion.
- **Categorias/etiquetas:** aprobar equivalencia por slug y casos donde una categoria legacy debe mapear a subcategoria/tag nuevo.
- **Autores:** crear entidad + rutas de autor en nuevo stack (recomendado si hay valor SEO) o definir destino alterno aprobado.
- **Eventos (336) y blog:** migrar contenido a CMS nuevo, mantener legado en subdominio/proxy, o retirar con 404/410 segun valor real.
- **Pan de la Palabra (1,419) y otras publicaciones (754):** decidir conservacion (proxy/migracion) vs retiro controlado por lotes con base en GSC.
- **Landings comerciales/menu:** definir destino para `/novedades`, `/periodicos`, `/pandelapalabra`, `/promociones`, `/joyeria`, `/libros`, `/ebooks`, `/biblias`, `/articulos-religiosos`.
- **Paginas informativas/legales:** migrar/rehacer `/ayuda/*`, `/editorial/*`, `/libreria/ubicacion/` antes del switch DNS.
- **Rutas funcionales:** definir manejo de `/login`, `/register`, `/perfil`, `/busqueda`, `/libreria/carrito`.
- **URL anomala de blog:** confirmar canonical correcto y corregir enlace `/sanpablo.co/blog-sanpablo/`.
- **Sitemap legacy corrupto:** decidir limpieza en origen (si se mantiene temporalmente) para eliminar `sanpablo.coNone` y URL anidada.

## Dependencias tecnicas

- Acceso GSC/Analytics y (si existe) logs de servidor/CDN.
- Acceso a BD/CMS legacy para exportar URLs y metadatos.
- Acceso a DB/API nueva para exportar slugs reales.
- Definicion de infraestructura de cutover (dominio, CDN/proxy, reglas 301, manejo de /media/).
- Aprobacion de arquitectura para contenido no-catalogo (CMS/pages/proxy).

## Criterio de seguridad para fase siguiente (propuesta)

- No publicar redirecciones masivas sin muestra validada.
- No eliminar contenido legacy con trafico/enlaces sin reemplazo o 301.
- No usar 302 para migracion permanente; reservar 301 para equivalencias reales.
- Mantener trazabilidad: cada redirect con fuente, destino, evidencia y aprobador.
