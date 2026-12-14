# P0-B — Normalización de URLs de medios CMS

**Fecha:** 2026-12-14  
**Modo:** SDD / implementación controlada (sin resync masivo, sin cambios de DB/API/frontend)

## 1. Objetivo

Unificar la resolución de URLs de medios (imágenes) en Payload CMS para que Productos, Categorías y Banners sincronicen URLs consistentes a NestJS.

## 2. Inspección (evidencia)

### Archivos inspeccionados
- `apps/cms/src/collections/Products.ts` (afterChange usa `mapPayloadProductToSync`)
- `apps/cms/src/collections/Categories.ts` (afterChange inline)
- `apps/cms/src/collections/Banners.ts` (afterChange inline)
- `apps/cms/src/sync/nestjs-sync.ts` (`mapPayloadProductToSync`, firma HMAC)
- `apps/cms/src/collections/Media.ts` (upload local `staticDir: "uploads/media"`, mimeTypes imagen)
- `apps/cms/.env.example` / `apps/web/.env.example` (variables de URL)
- Consumo actual (solo lectura): `apps/web` resuelve URLs absolutas/relativas con `NEXT_PUBLIC_CMS_URL`.

### Diagnóstico

| Hallazgo | Evidencia | Impacto |
|---|---|---|
| Duplicación de lógica de resolución de media | Categories y Banners tenían bloques inline casi iguales; Products resolvía en `mapPayloadProductToSync` | Drift y bugs por cambios parciales |
| Productos no normalizaban URL relativa | `mapPayloadProductToSync` tomaba `image.url`/string tal cual (sin prefijo base) | Podían sincronizarse URLs relativas (`/api/media/file/...`) dependientes del consumidor |
| Categories/Banners hardcodeaban localhost | `http://localhost:${process.env.PORT ?? 3001}` en resolución | Riesgo en despliegue (AWS/otro dominio) |
| Banners tenía caso relativo en objeto poblado sin normalizar | cuando `data.image`/`data.mobileImage` venía como objeto con `url` relativa, se asignaba directo | URL relativa inconsistente |
| Sin variable pública explícita de CMS | no existía `CMS_PUBLIC_URL` en `.env.example` | Configuración de producción ambigua |

### Contrato observado (compatibilidad)
- API/NestJS guarda strings nullable (`imageUrl`, `headerImageUrl`, `galleryImageUrls`, `mobileImageUrl`).
- Web ya tolera URLs absolutas y relativas (prefija base CMS cuando corresponde).
- Por tanto, normalizar a URL absoluta de CMS es **compatible**.

## 3. Diseño aplicado

Se creó un helper único reutilizable:

- `apps/cms/src/sync/media-url.ts`
  - `getCmsPublicBaseUrl()`
  - `resolveCmsMediaUrl(rawUrl)`

### Reglas
- `null` / `undefined` / vacío / no-string => `null`
- URL absoluta (`http://` o `https://`) => se conserva (trim)
- URL relativa (`/api/media/...` o `api/media/...`) => se prefija con base pública del CMS
- Base pública (orden): `CMS_PUBLIC_URL` -> `PAYLOAD_PUBLIC_SERVER_URL` -> `http://localhost:${PORT||3001}` (fallback local)
- No lanza excepción (evita romper guardado en CMS); falla "soft" a `null`/valor original según caso.

### Cobertura de casos
- Desarrollo local ✅ (fallback localhost:PORT)
- Producción ✅ (con `CMS_PUBLIC_URL` configurada)
- URL absoluta externa ✅
- Ruta relativa Payload ✅
- Valor nulo/faltante ✅
- Registros existentes ✅ (no se modifican; se normalizan en próximos guardados/sync naturales)

## 4. Implementación

### Archivos modificados
- `apps/cms/src/sync/nestjs-sync.ts` (usa `resolveCmsMediaUrl` para imagen principal y galería de productos)
- `apps/cms/src/collections/Categories.ts` (usa helper compartido para `image` y `headerImage`)
- `apps/cms/src/collections/Banners.ts` (usa helper compartido para `image` y `mobileImage`)
- `apps/cms/.env.example` (documenta `CMS_PUBLIC_URL`)

### Archivo creado
- `apps/cms/src/sync/media-url.ts`

### No realizado (por alcance)
- No frontend
- No API
- No DB/migraciones
- No resync masivo
- No cambios de infraestructura

## 5. Pruebas / validación

### Smoke test de lógica (equivalente a casos solicitados)
Se validó la lógica del helper con casos:
- `null` / `undefined` / vacío => `null`
- relativa `/api/media/file/x.png` => `http://localhost:3001/api/media/file/x.png` (fallback local)
- relativa sin `/` inicial => prefijo correcto
- absoluta local `http://localhost:3001/...` => se conserva
- externa `https://cdn.example.com/img.png` => se conserva
- con `CMS_PUBLIC_URL=https://cms.sanpablo.com/` => `https://cms.sanpablo.com/api/media/file/x.png`
- con `PORT` alterno (fallback) => usa puerto configurado

Resultado: **OK**.

### TypeScript CMS
- `cd apps/cms && npx tsc --noEmit --pretty false`
- Resultado: **solo errores preexistentes** en `scripts/sync-initial-categories.ts` (líneas 111/113, `Identifier expected` / `Expression expected`), no relacionados con P0-B.

## 6. Riesgos y notas

- **Registros existentes** con URLs antiguas (relativas o localhost) permanecen hasta que el documento se vuelva a guardar/sincronizar de forma natural. (Se evita resync masivo por instrucción).
- **Producción sin `CMS_PUBLIC_URL`**: el helper caerá al fallback localhost:PORT (comportamiento heredado). Se documentó `CMS_PUBLIC_URL` en `.env.example`; se recomienda configurarla en stage/prod.
- **Scripts legacy** (`sync-initial-categories.ts`) aún contienen lógica de URL local y además tienen error TS preexistente; no se tocaron para evitar ampliar alcance.
- No se detectó necesidad de cambiar API/frontend para conservar contratos.

## 7. Conclusión

P0-B queda implementado con una estrategia única de normalización de URLs de medios en CMS para Productos/Categorías/Banners, compatible con contratos actuales y sin tocar datos existentes ni capas fuera de alcance.
## 8. Ajuste adicional (validación estricta en producción)

**Fecha:** 2026-12-14 (ajuste puntual)

### Cambio
- `apps/cms/src/sync/media-url.ts`
  - `CMS_PUBLIC_URL` sigue como prioridad 1.
  - `PAYLOAD_PUBLIC_SERVER_URL` sigue como prioridad 2.
  - Fallback `http://localhost:${PORT||3001}` **solo en desarrollo**.
  - En **producción**, si faltan ambas variables, lanza error explícito de configuración.
  - Valida formato de URL base y protocolo `http/https`.
  - Las URLs absolutas externas válidas se conservan sin cambios.

### Pruebas automatizadas persistentes
- Archivo: `apps/cms/scripts/test-media-url.mjs`
- Ejecución: `node scripts/test-media-url.mjs` (desde `apps/cms`)
- Casos cubiertos:
  - Desarrollo sin variables: usa localhost.
  - Producción sin variables: falla explícitamente.
  - Producción con `CMS_PUBLIC_URL`: funciona.
  - Producción con `PAYLOAD_PUBLIC_SERVER_URL`: funciona.
  - URL absoluta externa: se conserva.
  - URL relativa: se resuelve correctamente.
  - Prioridad de `CMS_PUBLIC_URL` sobre `PAYLOAD_PUBLIC_SERVER_URL`.
  - URL configurada inválida / protocolo no permitido: falla.
  - Valores nulos/vacíos: `null`.
- Resultado: **11/11 PASS**.

### Validación TS
- `npx tsc --noEmit --pretty false` (apps/cms): solo errores preexistentes no relacionados (`scripts/sync-initial-categories.ts`).

### Nota de riesgo
- En producción, una URL relativa a normalizar sin `CMS_PUBLIC_URL`/`PAYLOAD_PUBLIC_SERVER_URL` ahora fallará de forma explícita (comportamiento solicitado). Esto evita generar URLs localhost en producción; requiere que los entornos productivos tengan la variable configurada.
