# 01 - Arquitectura

## Estado
**Implementado y verificado (base MVP).** La arquitectura objetivo descrita en SDD existe en código con desviaciones menores y componentes pendientes de producción.

## Estructura del monorepo
Evidencia: `package.json` raíz, `pnpm-workspace.yaml`, `turbo.json`.

- Monorepo pnpm (`pnpm@10.34.3`, Node `>=20`).
- Workspaces: `apps/*`, `packages/*` (no se observaron paquetes en `packages/`).
- Apps:
  - `apps/api` (`@portal/api`): NestJS 11.
  - `apps/cms` (`@portal/cms`): Payload CMS 3 + Next.js 16.
  - `apps/web` (`@portal/web`): Next.js 16 + React 19.
- Turbo tasks: `build`, `dev` (no cache/persistent), `lint`, `format`, `clean`.

## Componentes y responsabilidades

| Componente | Responsabilidad | Evidencia |
|---|---|---|
| Web (Next.js) | UI catálogo/home/detalle/etiquetas; consume API NestJS vía servicios | `apps/web/app/*`, `apps/web/services/*`, `apps/web/lib/site.ts` |
| API (NestJS) | Fuente de verdad para consumo storefront; CRUD/sync de catálogo; persistencia PostgreSQL | `apps/api/src/app.module.ts`, `products/*`, `categories/*`, `subcategories/*`, `tags/*`, `banners/*` |
| CMS (Payload) | Administración editorial y media; dispara hooks de sincronización a API | `apps/cms/src/payload.config.ts`, `collections/*`, `sync/nestjs-sync.ts` |
| PostgreSQL 16 | Persistencia relacional del catálogo/API | `docker-compose.yml`, `apps/api/prisma/schema.prisma` |
| SQLite (Payload) | Persistencia interna del CMS | `apps/cms/.env.example` (`DATABASE_URL=file:./payload.db`), `payload.config.ts` sqliteAdapter |
| Prisma 6 | ORM/cliente/migraciones API | `apps/api/package.json`, `schema.prisma`, `prisma/migrations/*` |

## Diagrama de arquitectura (C4 simplificado)

```mermaid
flowchart LR
    U[Usuario / Navegador] -->|HTTP| WEB[Next.js Web :3000]
    ADM[Editor/Admin] -->|HTTP Admin| CMS[Payload CMS :3001]
    WEB -->|GET /api/v1/*\nNEXT_PUBLIC_API_URL| API[NestJS API :3003 local / 3000 default]
    CMS -->|POST/PATCH /api/v1/sync/*\nHMAC-SHA256 + timestamp| API
    API -->|Prisma| PG[(PostgreSQL 16 :5433 host)]
    CMS -->|SQLite adapter| SQ[(SQLite payload.db)]
    CMS -->|uploads/media local| FS[(Filesystem uploads/media)]

    subgraph Monorepo
      WEB
      API
      CMS
    end
```

## Flujos de comunicación

### 1) Lectura storefront (verificado)
- Web usa `apiFetch()` con `NEXT_PUBLIC_API_URL` (`apps/web/services/api-client.ts`).
- Servicios específicos: productos, categorías, subcategorías, banners, tags.
- Rutas web consumen servicios server-side (categoría/subcategoría/tag/producto) o client-side (home).

### 2) Sincronización editorial CMS → API (verificado)
- Hooks `afterChange/afterDelete` en colecciones CMS llaman cliente sync (`apps/cms/src/sync/nestjs-sync.ts`).
- Cliente sync firma body con `HMAC-SHA256(secret, "${timestamp}.${rawBody}")` y envía headers `x-timestamp`, `x-hmac-signature`.
- API valida con `HmacAuthGuard` (timestamp ±5 min, timing-safe compare) y aplica upsert/deactivate.
- Errores de sync se registran en CMS y **no bloquean** la operación editorial (catch/log).

### 3) Escritura administrativa directa API (verificado)
- `POST/PATCH/DELETE /api/v1/products` protegidos por `AdminApiKeyGuard` (`x-admin-api-key`).
- No se observó consumo frontend de estos endpoints.

## Puertos y servicios observados

| Servicio | Puerto/config | Evidencia |
|---|---:|---|
| PostgreSQL (Docker) | Host `127.0.0.1:5433` -> contenedor `5432` | `docker-compose.yml` |
| API NestJS | `PORT` env, default `3000` | `apps/api/src/main.ts`, `.env.example` |
| Web Next.js | script `next dev` (default 3000) | `apps/web/package.json` |
| CMS Payload/Next | `next dev -p 3001` | `apps/cms/package.json` |
| CMS->API (ejemplo env) | `API_URL=http://localhost:3003` | `apps/cms/.env.example` |

**Hallazgo de configuración:** hay inconsistencia potencial de puertos entre defaults (`API default 3000`, Web default 3000, CMS ejemplo apunta a API 3003). Requiere convención única por entorno.

## Manejo de imágenes y archivos
- CMS usa almacenamiento local `uploads/media` con MIME restringido a JPEG/PNG/WebP (`apps/cms/src/collections/Media.ts`).
- CMS resuelve URLs de media para sincronización (absolutiza `localhost:PORT` cuando recibe ruta relativa) en categorías/banners.
- Web resuelve URLs de imagen contra `NEXT_PUBLIC_CMS_URL` (`lib/site.ts`, páginas/componentes).
- Next image config permite remoto `http://localhost:3001/api/media/**` y `dangerouslyAllowLocalIP` solo en desarrollo (`apps/web/next.config.ts`).

## Configuración y secretos (sin revelar valores)
- **API `.env.example`:** `PORT`, `DATABASE_URL`, `HMAC_SYNC_SECRET`, `ADMIN_API_KEY`, `CORS_ORIGINS`.
- **CMS `.env.example`:** `DATABASE_URL` (SQLite), `PAYLOAD_SECRET`, `API_URL`, `HMAC_SYNC_SECRET`.
- **Web `.env.example`:** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CMS_URL` (+ uso de `NEXT_PUBLIC_SITE_URL` en código).
- **Raíz:** existe `.env` (no inspeccionado por política de secretos). Docker compose consume variables Postgres.

## Dependencias internas/externas relevantes
- Internas: Web depende de API por HTTP; CMS depende de API por HTTP; no hay paquetes compartidos en `packages/`.
- Externas clave: NestJS, Prisma, Payload, Next.js, React, Tailwind 4, Swiper.
- Integración SAP: **no implementada** (no hay módulo/cliente SAP).

## Decisiones arquitectónicas observadas (alineadas con SDD)
- Next.js consume NestJS (no acceso directo frontend->Payload como patrón principal). Evidencia: servicios web apuntan a `/api/v1`.
- Payload administra contenido y sincroniza a NestJS por hooks.
- Eliminaciones como desactivación lógica en sync (producto/banner/categoría/tag/subcategoría).
- Categorías/subcategorías como tablas separadas (ADR/modelo Prisma).

## Hallazgos y riesgos arquitectónicos

| Hallazgo | Riesgo | Impacto | Prioridad |
|---|---|---|---|
| Duplicidad de endpoint sync categorías (`/api/v1/categories/sync/categories` y `/api/v1/sync/categories`) | Ambigüedad contractual y mantenimiento | Integraciones pueden usar ruta incorrecta | P2 |
| Sin contratos compartidos (tipos/OpenAPI) entre apps | Drift de DTOs/tipos | Errores en runtime y mayor costo de cambio | P2 |
| Sync por hook sin cola durable/DLQ | Pérdida temporal de consistencia ante caídas prolongadas | Catálogo desalineado CMS/API | P1 |
| Web depende de CMS para imágenes pero de API para datos | Acoplamiento operativo dual | Fallas parciales visibles en frontend | P2 |
| No hay capa BFF/edge cache explícita | Carga directa al API y fetches repetidos | Latencia y costo al escalar | P2 | 
