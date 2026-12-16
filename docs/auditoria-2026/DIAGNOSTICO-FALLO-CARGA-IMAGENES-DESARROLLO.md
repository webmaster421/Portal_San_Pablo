# Auditoría: fallos de carga de imágenes al iniciar San Pablo en desarrollo

**Fecha:** 2026-12-16  
**Modo:** solo análisis (sin cambios de código/configuración/DB/infra)  
**Alcance:** arranque dev, flujo frontend→API→CMS, construcción/carga de URLs de imagen

---

## 1. Resumen ejecutivo

La causa raíz más probable es una **condición de carrera de arranque** entre Web (Next.js), API (NestJS) y CMS (Payload), combinada con **manejo silencioso de errores en el frontend** y **carga directa de imágenes desde el CMS** (`next/image` con `unoptimized`).

En el primer arranque, la web puede quedar lista antes que API/CMS. La Home (`app/page.tsx`) dispara peticiones en `useEffect` y, si fallan, vacía el estado en `catch` sin reintento. Además, aunque los datos lleguen, las imágenes apuntan a `http://localhost:3001/...` (CMS) y el navegador las pide directamente; si el CMS aún no responde, la imagen falla. Como no existe lógica de reintento/recuperación, la UI solo se “recupera” al recargar la página cuando los servicios ya están disponibles.

**Certeza:** *Probable/alta por evidencia estática*; requiere prueba de ejecución (Network/console en primer arranque) para confirmación definitiva.

---

## 2. Arquitectura actual de carga

### Servicios (dev)
- **Web (Next.js):** `apps/web`, script `next dev` (puerto por defecto 3000). `apps/web/package.json`.
- **API (NestJS):** `apps/api`, script `nest start --watch`. Puerto por defecto `3000` en código (`apps/api/src/main.ts`), pero `.env`/web esperan `3003`.
- **CMS (Payload + Next):** `apps/cms`, script `next dev -p 3001`.
- **DB Postgres (docker):** solo servicio `postgres` en `docker-compose.yml` (puerto host `127.0.0.1:5433`), con healthcheck.

### Flujo de datos/imagen
1. Home cliente (`apps/web/app/page.tsx`) llama servicios web (`getBanners/getCategories/getSubcategories/getProducts`).
2. Servicios web usan `apiFetch` (`apps/web/services/api-client.ts`) contra `NEXT_PUBLIC_API_URL`.
3. API NestJS expone `/api/v1/*` y lee PostgreSQL (Prisma). Devuelve `imageUrl`/`headerImageUrl`/`mobileImageUrl` almacenados en DB.
4. CMS Payload sirve media local desde `uploads/media` (`apps/cms/src/collections/Media.ts`, `staticDir: "uploads/media"`). URLs de media suelen ser `/api/media/file/<filename>`.
5. Browser renderiza `<Image unoptimized src="http://localhost:3001/...">` o usa URL construida por `resolveImageUrl`.

---

## 3. Análisis del arranque de servicios

### Evidencia
- Raíz `package.json`: solo `dev: "turbo run dev"` (no hay `dev:all` ni espera de readiness). 
- `pnpm-workspace.yaml`: `apps/*`, `packages/*`.
- `turbo.json`: task `dev` con `"cache": false`, `"persistent": true`; no depende de healthchecks ni orden.
- `apps/web/package.json`: `dev: next dev`.
- `apps/api/package.json`: `dev: nest start --watch`.
- `apps/cms/package.json`: `dev: cross-env NODE_OPTIONS=--no-deprecation next dev -p 3001`.
- `docker-compose.yml`: solo `postgres` con healthcheck (`pg_isready`); no define web/api/cms ni healthchecks HTTP.

### Conclusión
- **No existe orquestación de readiness** entre web/api/cms. Turbo ejecuta tareas `dev` persistentes en paralelo.
- **No hay healthchecks HTTP** para API/CMS ni scripts tipo `wait-on`.
- **Existe riesgo real de race condition**: web puede atender antes de que API/CMS acepten conexiones.

**Clasificación:** Confirmada (por configuración).

---

## 4. Análisis de peticiones del frontend

### Evidencia (`apps/web/app/page.tsx`)
- Componente cliente (`"use client"`).
- Carga inicial en 4 `useEffect` independientes (líneas ~69-121): banners, categorías, subcategorías, productos.
- Cada efecto: `getX().then(set...).catch(() => set vacío / loading false)`.
- No hay: reintentos, backoff, timeout explícito, AbortController, estado de error visible, botón “reintentar”, ni coordinación entre cargas.
- `getBanners` usa `{ cache: "no-store" }`; otros usan defaults de `apiFetch`.

### Evidencia (`apps/web/services/api-client.ts`)
- `apiFetch` construye URL con `NEXT_PUBLIC_API_URL` y hace `fetch` directo.
- Lanza error si `!response.ok` o si falta `NEXT_PUBLIC_API_URL`.
- No implementa retries, timeout, circuit breaker ni clasificación de errores transitorios.

### Evidencia de servicios
- `banner.service.ts`: `GET /api/v1/banners`.
- `category.service.ts`: `GET /api/v1/categories`, `GET /api/v1/categories/slug/:slug`.
- `product.service.ts`: `GET /api/v1/products` etc., con `next: { revalidate: 60 }` en algunos métodos.
- `getCategories()`/`getSubcategories()` (usados en home) no pasan `init` especial.

### Conclusión
- Si API no está lista en el primer montaje, la promesa rechaza y el `catch` deja estado vacío. **No hay recuperación automática**; solo una recarga/remontaje vuelve a disparar los `useEffect`.
- Esto puede producir “página sin datos” (no solo imágenes) en arranques fríos.

**Clasificación:** Confirmada (por código).

---

## 5. Análisis de imágenes y URLs

### Construcción de URL
- `apps/web/lib/image-url.ts` (`resolveImageUrl`):
  - Acepta string u objeto `{url}`.
  - Si ya es `http(s)://`, la devuelve tal cual.
  - Si es relativa, prefija `cmsBaseUrl ?? NEXT_PUBLIC_CMS_URL ?? ""`.
  - Si `NEXT_PUBLIC_CMS_URL` está vacío y llega ruta relativa, devolvería una URL relativa al host web (`/api/media/...`) que no corresponde al CMS en dev.
- `CategoryHighlightCard.tsx` y `HomeHeroBannerSection.tsx` construyen URL manualmente (misma lógica básica: si no empieza con `http`, prefija `cmsUrl`).
- `ProductCard.tsx` usa `resolveImageUrl` (prop `imageSrc` o `product.imageUrl`).
- `ProductDetailGallery.tsx` recibe `images: string[]` ya resueltas por página.

### Carga/render
- `unoptimized` confirmado en:
  - `apps/web/components/home/HomeHeroBannerSection.tsx` (`<Image ... unoptimized />`)
  - `apps/web/components/home/CategoryHighlightCard.tsx` (`unoptimized`)
  - `apps/web/components/product/ProductDetailGallery.tsx` (`unoptimized`)
  - `apps/web/components/ProductCard.tsx` (`unoptimized`)
- Con `unoptimized`, el navegador solicita la imagen **directamente** al host de la URL (CMS). No pasa por optimizador Next.

### Next.js image config
- `apps/web/next.config.ts`:
  - `remotePatterns` permite solo `protocol:http, hostname:localhost, port:3001, pathname:/api/media/**`.
  - `dangerouslyAllowLocalIP: isLocalDevelopment`.
- Implicación: para imágenes **optimizadas** por Next, solo URLs que calcen exactamente ese patrón serían válidas. Para imágenes `unoptimized` actuales, esta restricción no aplica al fetch del browser, pero sí limita uso futuro de optimización.

### CMS media
- `apps/cms/src/collections/Media.ts`: `upload.staticDir = "uploads/media"`, mime types imagen (`jpeg/png/webp`), `read: () => true`.
- Las URLs de Payload para archivos suelen exponerse bajo `/api/media/file/...` (compatible con patrón `/api/media/**`).

### API/CORS
- `apps/api/src/main.ts`: CORS permite por defecto `http://localhost:3000` y `http://localhost:3001`. Web consume API por fetch (CORS OK para web localhost:3000). Imágenes se cargan como recursos estáticos desde CMS (no requieren CORS XHR; el navegador las pide como `<img>`).

### Hallazgos
- **No se observó** en código un mecanismo de retry `onError` para imágenes.
- **No se observó** fallback por imagen rota (solo fallback cuando no hay URL).
- Si CMS no está listo, la request de imagen falla a nivel navegador y queda rota hasta recarga.

**Clasificación:** Confirmada (mecanismo de carga/error). “CMS no listo al primer request” es Probable/Pendiente de confirmación runtime.

---

## 6. Auditoría de la comunicación entre servicios

### Recorrido
1. **Frontend** pide datos a API (`NEXT_PUBLIC_API_URL`, default esperado `http://localhost:3003`).
2. **NestJS** (`apps/api`) sirve `/api/v1/*` desde Prisma/PostgreSQL. Guarda `imageUrl` como string en DB (campo poblado por sync CMS).
3. **Sync CMS→API** (`apps/cms/src/sync/nestjs-sync.ts`) resuelve media con `resolveCmsMediaUrl()` (`apps/cms/src/sync/media-url.ts`):
   - Si URL absoluta, se conserva.
   - Si relativa, usa `CMS_PUBLIC_URL` o `PAYLOAD_PUBLIC_SERVER_URL`; en producción exige base válida; en dev puede caer a `http://localhost:3001`.
4. **Payload CMS** sirve archivo desde `uploads/media` (`staticDir`).
5. **Browser** carga imagen desde URL final.

### Diferencias/risgos observados
- `resolveCmsMediaUrl` en CMS puede usar fallback `http://localhost:3001` en dev (si no hay env). Esto genera URLs absolutas localhost en DB; funciona solo en entorno local con ese host/puerto.
- `resolveImageUrl` en web también depende de `NEXT_PUBLIC_CMS_URL`.
- Si en algún momento se guardaron URLs con host distinto (`127.0.0.1`, puerto distinto), el browser/Next podrían fallar; no se verificó contenido real de DB (sin tocar DB).

**Clasificación:** Parcialmente confirmada por código; datos reales en DB pendientes de verificación.

---

## 7. Causas identificadas y clasificarlas

| Problema | Evidencia encontrada | Archivo afectado | Probabilidad | Impacto |
|---|---|---|---|---|
| Servicios dev arrancan en paralelo sin readiness | `turbo.json` (`dev` persistent, sin depends/healthcheck); root `package.json` solo `turbo run dev`; no scripts wait-on | `package.json`, `turbo.json`, `apps/*/package.json` | **Confirmada** | Alto: API/CMS pueden no estar listos en primera carga |
| Home silencia fallos de fetch y no reintenta | `useEffect` + `.catch(() => set vacío/loading false)` sin retry/estado error | `apps/web/app/page.tsx` | **Confirmada** | Alto: deja UI vacía hasta recarga manual |
| `apiFetch` sin timeout/retry para fallos transitorios | `fetch` directo, solo throw en `!ok`; sin retry/backoff | `apps/web/services/api-client.ts` | **Confirmada** | Medio/alto: arranque frío y fallos temporales se vuelven permanentes en la vista |
| Imágenes dependen de CMS en `localhost:3001` y se cargan directo (`unoptimized`) | `unoptimized` en banner/categoría/producto/galería; URLs prefijadas a CMS | `apps/web/components/home/HomeHeroBannerSection.tsx`, `CategoryHighlightCard.tsx`, `ProductCard.tsx`, `product/ProductDetailGallery.tsx`, `apps/web/lib/image-url.ts` | **Confirmada** | Alto: si CMS no responde, imagen rota |
| No hay recuperación de `onError`/retry en imágenes | No se observó handler de error/retry en componentes de imagen | Componentes de imagen listados | **Confirmada** | Medio: un fallo puntual no se autocorrige |
| `remotePatterns` de Next solo permite `/api/media/**` en localhost:3001 | Config actual de `next.config.ts` | `apps/web/next.config.ts` | **Confirmada** (config) | Bajo hoy (hay `unoptimized`), medio si se activa optimización |
| URLs de media en DB podrían apuntar a host/puerto inválido para el entorno | `resolveCmsMediaUrl` usa fallback localhost en dev; no se inspeccionó DB real | `apps/cms/src/sync/media-url.ts`, datos en DB | **Pendiente de verificación en ejecución** | Medio/alto según datos |
| CORS bloqueando imágenes | Imágenes se cargan como `<img>`/`next/image unoptimized`; CORS no aplica igual que XHR; API CORS sí configurado | `apps/api/src/main.ts` | **Descartada** como causa principal | Bajo |
| Next optimizer cacheando error | Posible con imágenes optimizadas, pero componentes clave usan `unoptimized` | `apps/web/next.config.ts`, componentes | **Poco probable** | Bajo |

---

## 8. Propuestas de solución priorizadas (NO implementar ahora)

### P0 — Corrección mínima
1. **Arranque ordenado/readiness en dev**
   - Problema: race web/api/cms.
   - Archivos: `package.json` raíz, scripts dev (posible `apps/*/package.json` o script nuevo), opcional `turbo.json`.
   - Ventaja: elimina causa principal.
   - Riesgo: cambia DX; puede enmascarar errores reales si espera infinito.
   - Complejidad: baja.
   - Efecto secundario: arranque más lento pero estable.

2. **Reintento controlado en fetches de Home (solo transitorios)**
   - Problema: primer fallo deja estado vacío.
   - Archivos: `apps/web/app/page.tsx` (o hook/util de fetch), `apps/web/services/api-client.ts`.
   - Ventaja: recupera ante arranque frío.
   - Riesgo: loops si API realmente caída.
   - Complejidad: baja/media.
   - Efecto: más requests en arranque.

3. **Manejo de error visual + retry manual/automático**
   - Problema: fallo silencioso.
   - Archivos: `apps/web/app/page.tsx`, componentes Home.
   - Ventaja: observabilidad para usuario/dev.
   - Riesgo: cambios UI.
   - Complejidad: baja.

### P1 — Robustez
4. **Health checks HTTP reales (API/CMS)**
   - Archivos: API (`/health` endpoint), CMS (endpoint/route), scripts de arranque.
   - Ventaja: readiness real, no solo puerto abierto.
   - Riesgo: exponer endpoint; mantenerlo.
   - Complejidad: media.

5. **Recuperación de imágenes (`onError` con retry limitado / fallback)**
   - Archivos: `ProductCard.tsx`, `CategoryHighlightCard.tsx`, `HomeHeroBannerSection.tsx`, `ProductDetailGallery.tsx`.
   - Ventaja: reintenta cuando CMS llega tarde.
   - Riesgo: loops de carga; parpadeo.
   - Complejidad: baja.

6. **Unificar resolución de URL de imagen**
   - Archivos: `CategoryHighlightCard.tsx`, `HomeHeroBannerSection.tsx` para usar `resolveImageUrl`.
   - Ventaja: una sola regla.
   - Riesgo: regresión si hay URLs raras.
   - Complejidad: baja.

### P2 — Arquitectura
7. **Estrategia de media para prod/AWS (S3/CloudFront o storage adapter Payload)**
   - Problema: media local en CMS no escala y depende de host local.
   - Archivos: CMS (`payload.config.ts`, Media/storage adapter), sync (`media-url.ts`), envs.
   - Ventaja: URLs estables/CDN.
   - Riesgo: migración de archivos/URLs existentes.
   - Complejidad: alta.

8. **Normalizar contrato de URL de imagen (absoluta canónica o relativa controlada)**
   - Archivos: `apps/cms/src/sync/media-url.ts`, `apps/web/lib/image-url.ts`, consumidores.
   - Ventaja: menos ambigüedad localhost/127.0.0.1.
   - Riesgo: datos históricos con URLs antiguas.
   - Complejidad: media.

---

## 9. Plan de implementación por fases (cuando se apruebe)

1. **Fase A (confirmación runtime):** levantar stack dev, capturar Network/Console en primera carga; confirmar qué falla primero (API 3003, CMS 3001/media).
2. **Fase B (P0):** readiness/orden de arranque + retry controlado en Home/api-client + estado de error.
3. **Fase C (P1):** `onError`/retry en imágenes + unificación `resolveImageUrl` + healthchecks.
4. **Fase D (P2, separada):** estrategia media S3/CDN para despliegue AWS.

---

## 10. Pruebas necesarias para validar la corrección

- Arranque frío completo (sin servicios previos): abrir Home una sola vez; datos e imágenes deben cargar sin recargar.
- Simular API arriba tarde / CMS arriba tarde: verificar reintento/recuperación.
- Verificar Network: no quedan requests fallidas permanentes a `/api/v1/*` ni a `localhost:3001/api/media/*`.
- Verificar consola: sin errores repetidos de fetch/imagen.
- Probar con cache de navegador limpia y con cache existente.
- Probar rutas que usan ProductCard/galería/categorías.
- Confirmar que no se rompieron URLs absolutas externas (si existen).

---

## 11. Limitaciones de esta auditoría

- No se ejecutó el stack en runtime; no se inspeccionó DB ni respuestas HTTP reales.
- No se validó el contenido real de `imageUrl` en registros existentes.
- Conclusión de race condition: **muy probable por evidencia estática** (arranque paralelo + catch silencioso + imágenes directas a CMS), pendiente confirmación con traza de red.

---

## 12. Implementación P0-01 — Readiness y orden de arranque en desarrollo

**Fecha implementación:** 2026-12-16  
**Alcance:** solo P0-01 (orquestación/readiness dev). Sin reintentos HTTP frontend, sin recuperación de imágenes, sin cambios de contratos de negocio.

### Archivos modificados
- `apps/cms/src/app/(payload)/api/health/route.ts` (mejorado: readiness real de Payload)
- `scripts/dev-ready.mjs` (nuevo: orquestador dev con polling de readiness)
- `package.json` (raíz: `dev` usa orquestador; se agregó `dev:parallel` para modo anterior)
- `docs/auditoria-2026/DIAGNOSTICO-FALLO-CARGA-IMAGENES-DESARROLLO.md` (este documento)

### Decisiones técnicas
- **API health (existente, validado):** `GET /api/v1/health` (`apps/api/src/health/health.controller.ts`) ya ejecuta `SELECT 1` vía Prisma y devuelve `503` si DB no está disponible. No se cambió contrato; se consideró suficiente como readiness de API+DB.
- **CMS health (mejorado):** `GET /api/health` ahora inicializa/verifica Payload con `getPayload({ config: configPromise })`. Responde `200 {status:"ok",checks:{payload:{status:"up"}}}` cuando está listo; `503` con estado `down` en error. No expone detalles sensibles.
- **Orquestación sin dependencias nuevas:** se creó `scripts/dev-ready.mjs` (Node ESM, built-ins). Evita `sleep` fijo; usa polling HTTP con intervalo configurable (`READINESS_POLL_INTERVAL_MS`, default 2000ms) y timeout (`READINESS_TIMEOUT_MS`, default 180000ms).
- **Orden:** intenta `docker compose up -d postgres` (best-effort), luego inicia API y CMS en paralelo, espera readiness real de ambos, y solo entonces inicia web.
- **Compatibilidad Windows:** spawn usa `shell: isWin` para resolver `pnpm` en Windows; limpieza usa `taskkill /T /F` en Windows.
- **Servicios individuales preservados:** siguen disponibles `pnpm --filter @portal/api dev`, `pnpm --filter @portal/cms dev`, `pnpm --filter @portal/web dev`. Además `pnpm dev:parallel` conserva el arranque paralelo anterior (Turbo).
- **No se modificó Turbo para healthchecks:** Turbo no tiene healthcheck nativo; se optó por script Node explícito para control de readiness real.

### Cómo funciona ahora el arranque
- Comando recomendado: `pnpm dev` (raíz).
- Secuencia:
  1. Intenta levantar Postgres con Docker Compose (si Docker no está, continúa y lo reporta).
  2. Inicia `@portal/api` y `@portal/cms`.
  3. Hace polling a `http://localhost:3003/api/v1/health` y `http://localhost:3001/api/health`.
  4. Cuando ambos responden `200`, inicia `@portal/web`.
- Si un servicio dependiente se cae, el orquestador lo registra; si web termina, apaga el orquestador.

### Pruebas realizadas (reales)

| Prueba | Resultado | Evidencia |
|---|---|---|
| Sintaxis script | PASS | `node --check scripts/dev-ready.mjs` (sin errores) |
| Test unitario health API existente | PASS | `npx jest src/health/health.controller.spec.ts --runInBand` → 1 suite, 2 tests PASS |
| Smoke de orquestador (ejecución real) | PASS parcial / con hallazgo corregido | Primera ejecución falló por `spawn EINVAL` en Windows (`shell:false` con `pnpm.cmd`); se corrigió a `shell:isWin`. Segunda ejecución arrancó Postgres, inició API+CMS y mostró inicio de API en 3003; luego intentó iniciar web. La prueba se contaminó por procesos previos ya ocupando 3000/3001 en el entorno, por lo que no se completó un arranque limpio end-to-end. |
| Limpieza de procesos tras smoke | PASS | Se verificó que puertos 3000/3001/3003 quedaron libres tras cleanup manual. |

### Pruebas NO ejecutadas (pendientes)
- Arranque limpio end-to-end desde entorno sin puertos ocupados (validar que web arranca solo después de health OK de API y CMS).
- Arranque con API retrasada artificialmente (confirmar que web no inicia antes).
- Arranque con CMS retrasado artificialmente.
- Indisponibilidad de PostgreSQL (API health debe devolver 503 y orquestador debe seguir esperando).
- Recuperación después de que un servicio esté disponible.
- Validación en máquina Windows limpia (solo se validó entorno actual).

### Limitaciones conocidas
- El orquestador no "reordena" procesos ya compilando si un servicio tarda en compilar; espera por health HTTP (correcto), pero el timeout por defecto es 180s.
- Si hay puertos ocupados por procesos externos, los servicios fallarán (EADDRINUSE); el orquestador lo reporta pero no libera puertos.
- `docker compose up -d postgres` es best-effort; si Docker no está instalado, asume Postgres externo.
- La prueba E2E completa del orquestador quedó pendiente por contaminación de procesos previos en el entorno de ejecución.
- No se agregaron reintentos HTTP en frontend ni recuperación de imágenes (fuera de alcance P0-01).

---

## 13. Validación P0-01b — E2E del arranque y readiness

**Fecha:** 2026-12-16  
**Tipo:** validación de integración (sin nuevas funcionalidades, sin cambios de código)

### Restricciones respetadas
- Sin cambios de contratos/lógica de negocio/frontend/imágenes/URLs.
- Sin dependencias nuevas.
- No se implementó P0-02.
- No se terminaron procesos ajenos al proyecto: se usó `taskkill /PID <orchestratorPid> /T /F` solo sobre el PID del orquestador iniciado en cada prueba.
- No se eliminaron contenedores/volúmenes/datos de PostgreSQL.

### Resumen de estado

| Escenario | Estado | Nota |
|---|---|---|
| 1. Arranque limpio E2E | **PASS** | Web inició solo después de health 200 de API y CMS |
| 2. API retrasada (gate) | **PASS (simulado)** | Se usó health URL dummy para API; web no inició hasta que ambos health estuvieron OK. Simulación de delay no fue exacta por error de setup del dummy, pero la secuencia de gate quedó evidenciada |
| 3. CMS retrasado | **BLOCKED/PARCIAL** | No se ejecutó simulación aislada. La misma lógica de gate quedó evidenciada en escenario 2 (CMS ready primero, web esperó al otro health) |
| 4. PostgreSQL no disponible | **BLOCKED** | No se ejecutó para evitar riesgo/tiempo en entorno compartido; no se detuvo contenedor |
| 5. Timeout | **PASS** | Timeout reportó servicio/URL fallida; web no inició; orquestador salió y puertos quedaron libres |
| 6. Compatibilidad Windows | **PASS parcial** | `pnpm` ejecutó; se corrigió `spawn EINVAL` (P0-01 smoke previo); taskkill por árbol de PID funcionó; ejecución individual de servicios no reprobada en esta fase |

### Escenario 1 — Arranque limpio

- **Procedimiento:** verificación de puertos 3000/3001/3003 libres (`PORTS_FREE`); ejecución `node scripts/dev-ready.mjs` (orquestador P0-01) con redirección de logs; observación de logs/puertos; verificación HTTP final; cierre solo del árbol PID del orquestador.
- **Resultado esperado:** API inicia, CMS inicia, ambos health 200, web inicia solo después.
- **Resultado obtenido:** PASS.
- **Evidencia (log, orden real):**
  - `[dev:ready] Starting development services with readiness checks (P0-01).`
  - `[dev:ready] Waiting for API readiness: http://localhost:3003/api/v1/health`
  - `[dev:ready] Waiting for CMS readiness: http://localhost:3001/api/health`
  - `GET /api/health 200 ...` (CMS) -> `[dev:ready] CMS is ready.`
  - API Nest `Mapped {/api/v1/health, GET}` / app started -> `[dev:ready] API is ready.`
  - `[dev:ready] API and CMS are ready. Starting web...`
  - Next web `Ready in 366ms`
- **Evidencia HTTP:** `http://localhost:3003/api/v1/health` = 200, `http://localhost:3001/api/health` = 200, `http://localhost:3000` = 200.
- **Limpieza:** `taskkill /PID 33712 /T /F` (solo árbol del orquestador). Puertos 3000/3001/3003 quedaron libres.

### Escenario 2 — API retrasada (gate)

- **Procedimiento:** se ejecutó orquestador con `API_HEALTH_URL=http://localhost:13003/health` (dummy local controlado) y `CMS_HEALTH_URL` real. El orquestador inició API/CMS reales y polleó ambos URLs configurados.
- **Resultado esperado:** web no inicia mientras un health siga no-OK.
- **Resultado obtenido:** PASS (simulado). Secuencia observada:
  - `Waiting for API readiness: http://localhost:13003/health`
  - `Waiting for CMS readiness: http://localhost:3001/api/health`
  - `[dev:ready] CMS is ready.`
  - (espera API dummy)
  - `[dev:ready] API is ready.`
  - `[dev:ready] API and CMS are ready. Starting web...`
- **Evidencia adicional:** en un intento previo con dummy caído (503/no conexión), a los ~20s no existía `API is ready` ni `Starting web` ni puerto 3000 en escucha; solo 3001/3003 escuchando. Esto confirma que no hubo arranque prematuro de web.
- **Limitación:** la simulación de “delay exacto” no se completó limpiamente por un error de setup del dummy (`.mjs` con `require`); se rehízo, pero la temporización no fue controlada con precisión. La evidencia de gate/orden sí es válida.

### Escenario 3 — CMS retrasado

- **Procedimiento:** no se ejecutó simulación aislada.
- **Resultado esperado:** web espera a CMS.
- **Resultado obtenido:** BLOCKED/PARCIAL.
- **Evidencia indirecta:** el escenario 2 mostró que CMS puede estar listo primero y web aun así espera al health pendiente (API en ese caso). La lógica es simétrica en `waitForHealthy`/`Promise.all`.
- **Motivo:** limitar riesgo de procesos huérfanos/contaminación de puertos en entorno con ejecuciones previas.

### Escenario 4 — PostgreSQL no disponible

- **Procedimiento:** no ejecutado.
- **Resultado esperado:** API health 503; orquestador espera; web no inicia; al restaurar Postgres API pasa a OK y flujo continúa.
- **Resultado obtenido:** BLOCKED.
- **Motivo:** no se detuvo Postgres para evitar impacto; requiere ventana controlada. (El health de API ya está cubierto por test unitario: falla cuando DB no disponible.)

### Escenario 5 — Timeout

- **Procedimiento:** orquestador con `API_HEALTH_URL=http://localhost:39999/health`, `CMS_HEALTH_URL=http://localhost:39998/health`, `READINESS_TIMEOUT_MS=10000`, `READINESS_POLL_INTERVAL_MS=1000`.
- **Resultado esperado:** mensaje claro de timeout indicando servicio; web no inicia; limpieza.
- **Resultado obtenido:** PASS.
- **Evidencia:**
  - `[dev:ready] Timeout waiting for API readiness at http://localhost:39999/health (10000ms)` (stderr/log)
  - Puertos 3000/3001/3003 no quedaron en escucha tras el timeout.
  - Proceso orquestador no quedó vivo.
- **Nota:** la prueba confirma el timeout y ausencia de inicio de web. La limpieza de hijos depende del handler de `shutdown()` del orquestador (taskkill /T en Windows); no se observó web levantada y los puertos objetivo quedaron libres.

### Escenario 6 — Compatibilidad Windows

- **Resultado:** PASS parcial.
- **Evidencia:** ejecución con `pnpm`/Node en Windows OK; defecto `spawn EINVAL` con `shell:false` detectado y corregido en P0-01; `taskkill /PID <pid> /T /F` usado para limpieza de árbol; no se reprodujo EINVAL tras corrección.
- **Pendiente:** prueba manual completa de Ctrl+C interactivo en terminal real del usuario.

### Defectos encontrados
- **P0-01 (corregido durante smoke previo):** `spawn EINVAL` en Windows al lanzar `pnpm` con `shell:false`. Corrección aplicada en `scripts/dev-ready.mjs` (`shell: isWin`). Verificado por ejecución posterior.
- No se encontraron defectos nuevos en P0-01b que requirieran cambiar el orquestador.

### Archivos modificados en P0-01b
- `docs/auditoria-2026/DIAGNOSTICO-FALLO-CARGA-IMAGENES-DESARROLLO.md` (solo documentación).

### Conclusión de validación
- **P0-01 se considera validado parcialmente** para el objetivo principal: arranque limpio E2E comprobado y gate de readiness comprobado (web no inicia hasta que ambos health están OK). 
- Quedan **pendientes** por entorno: simulación aislada CMS-delayed, prueba controlada con PostgreSQL caído/recuperado, y prueba interactiva de Ctrl+C en consola Windows.
- No se avanzó a P0-02.

---

## 14. Validación P0-01c — Cierre de pruebas pendientes

**Fecha:** 2026-12-16  
**Tipo:** validación (prioridad pruebas). Sin implementación P0-02.

### Restricciones respetadas
- No se modificó código productivo/frontend/imágenes/contratos.
- No se modificó el orquestador.
- No se eliminaron volúmenes ni datos de PostgreSQL.
- No se detuvieron servicios compartidos ajenos a la prueba; Postgres detenido fue el contenedor del propio proyecto (`sanpablo-postgres-1`, compose del repo) y fue restaurado.
- Limpieza de procesos limitada a PIDs propios de las pruebas.

### Resumen

| Escenario | Estado | Nota |
|---|---|---|
| 1. PostgreSQL no disponible / recuperación | **PASS parcial** | API health refleja DB down/up correctamente; no se ejecutó E2E completo vía orquestador con DB down por interacción con `docker compose up -d` del propio orquestador |
| 2. Ctrl+C en Windows (terminal real) | **BLOCKED** | No hay terminal interactiva real en este entorno de ejecución |
| 2b. SIGINT simulado (equivalente parcial) | **FAIL** | El orquestador salió, pero hijos quedaron vivos (puertos 3000/3001/3003 ocupados) |
| 3. Limpieza de procesos | **FAIL/PARCIAL** | Timeout limpió y dejó puertos libres (P0-01b). SIGINT simulado dejó procesos huérfanos. Cierre normal no repro completo en esta fase |

### Escenario 1 — PostgreSQL no disponible

- **Procedimiento (controlado):**
  1. Confirmado contenedor proyecto `sanpablo-postgres-1` (docker compose del repo, puerto 5433).
  2. `docker compose stop postgres` (sin `-v`, sin eliminar volúmenes/datos).
  3. Inicio manual de API (`pnpm --filter @portal/api dev`, PID propio).
  4. Consulta `GET http://localhost:3003/api/v1/health`.
  5. `docker compose start postgres`.
  6. Nueva consulta a health.
  7. Cierre de API por PID propio.

- **Resultado obtenido:**
  - Con Postgres detenido: **503** `{"message":"El servicio de base de datos no está disponible","error":"Service Unavailable","statusCode":503}`.
  - Web no iniciada (no se inició).
  - Tras `docker compose start postgres`: health API pasó a **200** `{"status":"ok","info":{"database":{"status":"up"}}}`.

- **Estado:** PASS parcial.

- **Hallazgo importante (comportamiento real del orquestador):**
  - El orquestador ejecuta `docker compose up -d postgres` al inicio (best-effort). Por eso, en un arranque orquestado, puede **auto-recuperar** Postgres si Docker está disponible y el contenedor solo estaba detenido.
  - Si Postgres queda no disponible después (o Docker no disponible / DB inaccesible), la API health devuelve 503 y el orquestador **seguiría esperando hasta timeout** (no hay recuperación automática de DB por parte del orquestador, solo el `up -d` inicial). Esto no se probó E2E completo para evitar contaminar el entorno.

### Escenario 2 — Ctrl+C en Windows

- **Real (terminal interactiva):** BLOCKED (no disponible en este entorno).
- **Simulación ejecutada:** se envió `SIGINT` por Node (`process.kill(pid,'SIGINT')`) al PID del orquestador cuando web ya estaba lista.
- **Resultado:** **FAIL**.
  - El proceso orquestador (PID 7436) terminó.
  - Los procesos hijos quedaron activos: puertos 3000/3001/3003 seguían en LISTEN (PIDs 12300/8312/15872).
  - No se observó cierre en cascada de hijos.
- **Limpieza:** se terminaron solo esos PIDs propios (`taskkill /PID ... /T /F`). Puertos quedaron libres.
- **Limitación:** esto no equivale exactamente a Ctrl+C en consola interactiva de Windows; aun así evidencia riesgo de huérfanos ante señal/salida no manejada completamente.

### Escenario 3 — Limpieza de procesos

- **Cierre por timeout:** PASS (P0-01b) — timeout reportado, web no inició, puertos libres.
- **Cierre por SIGINT simulado:** FAIL — hijos huérfanos.
- **Terminación de servicio hijo:** no ejecutada en P0-01c.
- **Cierre normal:** no ejecutado como prueba dedicada.

### Criterio de cierre P0-01

No se cumplen todos los criterios de cierre:
- Arranque limpio E2E: PASS.
- Gate API/CMS: PASS.
- Timeout: PASS.
- PostgreSQL y recuperación: **parcial** (readiness/recuperación de API confirmada; E2E orquestado con DB no disponible no completado).
- Ctrl+C: **no comprobado en terminal real / FAIL en SIGINT simulado**.
- Limpieza de procesos: **incompleta/FAIL en SIGINT simulado**.

**Estado definitivo P0-01:** **PARCIALMENTE VALIDADA** (no cerrada).

### Archivos modificados en P0-01c
- `docs/auditoria-2026/DIAGNOSTICO-FALLO-CARGA-IMAGENES-DESARROLLO.md` (solo documentación)

---

## 15. P0-01d — Corrección de terminación de procesos hijos (Windows)

**Fecha:** 2026-12-16  
**Tipo:** corrección de defecto de orquestación dev (alcance limitado)

### Defecto original
- Al enviar SIGINT al orquestador (P0-01c), el proceso orquestador terminaba pero los procesos hijos (API/CMS/Web) seguían ejecutándose.
- Quedaban ocupados puertos 3000/3001/3003, generando colisiones en el siguiente arranque.

### Causa técnica (evidencia)
- `scripts/dev-ready.mjs` tenía `shutdown()` con `setTimeout(() => process.exit(500))` y cleanup no bloqueante; además no esperaba confirmación de salida de hijos.
- El cleanup era best-effort y no centralizaba una promesa única (riesgo de salida prematura).
- En Windows, `process.kill(pid, 'SIGINT')` / `child.kill('SIGINT')` no disparó el handler JS de forma confiable en las pruebas (el proceso terminó con señal), dejando huérfanos. Esto limita la validación automatizada de Ctrl+C; no prueba que Ctrl+C real de consola falle.

### Corrección implementada
Archivo modificado: `scripts/dev-ready.mjs`

- **Registro de procesos propios:** `Map` de hijos (`pid`, nombre, handle).
- **Shutdown centralizado/único:** `shutdown()` devuelve una sola promesa (`shutdownPromise`) para evitar limpiezas concurrentes.
- **Terminación controlada de árbol propio (Windows):** `taskkill /PID <pid> /T /F` vía `spawnSync` (sin `/F` selectivo extra; se usa `/F` para asegurar árbol en dev). Solo sobre PIDs registrados por el orquestador.
- **Espera de salida real:** loop de espera con timeout (`SHUTDOWN_TIMEOUT_MS`, default 8000ms) antes de forzar segunda pasada.
- **Señales manejadas:** `SIGINT`, `SIGTERM`, `SIGBREAK` (Windows), `uncaughtException`, `unhandledRejection`.
- **No sale con timeout ciego:** sale después de intento de cleanup y verificación.
- **Limpieza en salidas normales:** si `web` sale, dispara shutdown; salidas inesperadas de API/CMS se registran.

### Archivos modificados
- `scripts/dev-ready.mjs`
- `docs/auditoria-2026/DIAGNOSTICO-FALLO-CARGA-IMAGENES-DESARROLLO.md`

No se modificó API/CMS/frontend/Docker/DB/contratos.

### Pruebas ejecutadas

| Escenario | Resultado | Evidencia |
|---|---|---|
| Sintaxis | PASS | `node --check scripts/dev-ready.mjs` |
| Timeout de readiness (regresión P0-01b) | **PASS** | Log: `Timeout waiting for API readiness... (10000ms)` → `Shutting down (startup error)...` → `Sent termination to api tree` / `cms tree` → `api exited` / `cms exited` → `All owned child processes exited`. Puertos 3000/3001/3003 libres. Orquestador no quedó vivo. |
| SIGINT simulado durante espera readiness (`process.kill`) | **FAIL (método de prueba)** | Proceso terminó sin ejecutar handler visible; hijos quedaron en 3001/3003. Limpieza manual solo de PIDs propios. |
| SIGINT simulado como `child.kill('SIGINT')` desde Node | **FAIL (método de prueba)** | Proceso terminó con `signal=SIGINT` sin logs de shutdown; hijos quedaron en 3001/3003. Limpieza manual solo de PIDs propios. |
| Ctrl+C real en terminal Windows interactiva | **BLOCKED** | No disponible en este entorno de herramientas. |

### Limitaciones
- No se pudo validar Ctrl+C real en consola Windows interactiva (requerido por criterio de aceptación completo).
- Las pruebas de SIGINT externo en Windows no confirmaron ejecución del handler; pueden no equivaler a Ctrl+C real.
- No se reejecutó el E2E completo de arranque limpio tras el cambio (el cambio no afecta lógica de readiness, pero falta regresión E2E).
- No se ejecutaron escenarios: SIGINT cuando web ya está funcionando, SIGTERM, terminación inesperada de servicio hijo, cierre normal dedicado.

### Criterio de aceptación
**No aprobado aún** (pendiente validación manual Windows Ctrl+C / señal real en consola).

### Validación manual solicitada (Windows)
1. En PowerShell/CMD real: `pnpm dev`.
2. Esperar `API and CMS are ready. Starting web...` y web en 3000.
3. Presionar `Ctrl+C`.
4. Confirmar mensaje de shutdown y salida de hijos.
5. Verificar puertos libres: `Get-NetTCPConnection -LocalPort 3000,3001,3003` (sin resultados).
6. Repetir Ctrl+C durante espera de readiness.

No iniciar P0-02 hasta aprobación manual.

---

## 16. P0-01e — Validación de interrupción durante readiness (Ctrl+C)

**Fecha:** 2026-12-16  
**Tipo:** validación solicitada (solo pruebas)

### Escenario solicitado
Ejecutar `pnpm dev` en terminal interactiva Windows y presionar `Ctrl+C` mientras API/CMS inician o esperan readiness, antes de que Web inicie.

### Procedimiento ejecutado
1. Verificación previa de puertos: `Get-NetTCPConnection -LocalPort 3000,3001,3003 -State Listen` → sin listeners.
2. Se intentó ejecutar `pnpm dev` (vía `cmd /c pnpm dev`) y automatizar envío de Ctrl+C con `AttachConsole` + `GenerateConsoleCtrlEvent` desde PowerShell.
3. Se intentó observar momento previo al inicio de Web y luego comprobar puertos.

### Resultado real
**NO PASS (prueba no válida / no ejecutada según criterio requerido).**

- El método automatizado de Ctrl+C no interrumpió el proceso.
- La ventana de espera usada (15s) fue insuficiente para capturar el estado "antes de Web": el stack llegó a readiness completo y Web inició (`API and CMS are ready. Starting web...`, Next.js `Ready in 385ms`, puerto 3000 LISTEN).
- No se obtuvo evidencia de interrupción durante readiness.
- Tras detectar el fallo de la prueba, se limpiaron únicamente los PIDs propios de esa ejecución (`taskkill /PID <pid> /T /F` sobre PIDs del stack iniciado) y se verificó que 3000/3001/3003 quedaron libres.

### Evidencia
- Antes: sin listeners en 3000/3001/3003.
- Durante/resultado fallido de prueba: log mostró `API is ready.`, `API and CMS are ready. Starting web...`, web en 3000.
- Después de cleanup: `Get-NetTCPConnection -LocalPort 3000,3001,3003 -State Listen` → vacío.

### Limitación
- Este entorno de ejecución no proporciona una terminal Windows interactiva real donde un humano pueda presionar `Ctrl+C` en el momento exacto.
- La simulación por API de consola no fue confiable y no debe considerarse equivalente a Ctrl+C real.

### Estado
P0-01e **no aprobado** (prueba requerida no ejecutada de forma válida). P0-01 permanece **PARCIALMENTE VALIDADA / NO CERRADA** hasta validación manual real en terminal Windows.
