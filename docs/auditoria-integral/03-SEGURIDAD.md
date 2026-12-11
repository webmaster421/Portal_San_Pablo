# 03 - Seguridad

## Estado
**Parcialmente implementado.** Hay controles base valiosos (HMAC, API key admin, CORS explícito, auth en CMS, secreto Payload obligatorio), pero faltan controles estándar de hardening, validación runtime y gobernanza de seguridad para producción.

> Auditoría defensiva, solo lectura. No se realizaron pruebas de explotación.

## Resumen de hallazgos

| ID | Severidad | Hallazgo | Estado |
|---|---|---|---|
| SEC-01 | Alta | Validación runtime insuficiente en API (DTOs interface, sin ValidationPipe global) | Verificado |
| SEC-02 | Alta | Ausencia de rate limiting/throttling para API pública y endpoints sensibles | Verificado |
| SEC-03 | Media | Ausencia de Helmet/cabeceras de seguridad en API NestJS | Verificado |
| SEC-04 | Media | Endpoint público de diagnóstico `backend-check` expone datos de BD | Verificado |
| SEC-05 | Media | CORS depende de env pero con fallback localhost y sin política diferenciada por entorno | Verificado |
| SEC-06 | Media | Sync HMAC sin protección anti-replay más allá de ventana temporal (sin nonce/idempotency key) | Verificado |
| SEC-07 | Media | Manejo de errores de body parser silencia JSON inválido (`body={}`) | Verificado |
| SEC-08 | Baja | Logs/debug files en repo (`cms-logs.txt`, `next-dev.log`) y endpoint de health con detalle mínimo | Verificado |
| SEC-09 | Baja | Falta de política de seguridad para uploads/URLs de media en producción (localhost hardcode en CMS sync) | Verificado |
| SEC-10 | Informativo | Buenas prácticas presentes: HMAC timing-safe + ventana, API key timing-safe, secretos obligatorios en arranque | Verificado |

## Hallazgos detallados

| Elemento | Estado | Evidencia | Hallazgo | Riesgo | Impacto | Recomendación | Prioridad |
|---|---|---|---|---|---|---|---|
| Autenticación admin API | Parcial | `apps/api/src/common/guards/admin-api-key.guard.ts`, usado en `products.controller.ts` | Escrituras de productos protegidas por API key estática; no hay identidad/roles/rotación/auditoría | Filtración de key o uso indebido interno | Modificación/borrado lógico no trazable por usuario | Migrar a auth robusta (JWT/OIDC) con roles y auditoría; mantener key solo como mecanismo temporal interno | P1 |
| Autorización por roles | No implementado (API) | Solo `AdminApiKeyGuard` y `HmacAuthGuard`; no RBAC | No hay modelo de roles en API | Escalamiento funcional por diseño limitado | Difícil delegación segura | Definir RBAC para endpoints admin futuros | P2 |
| Protección endpoints públicos | Parcial | Mapa de controllers (`@Get` públicos, `backend-check` público) | `GET /api/v1/backend-check` expone registros de tabla `BackendCheck` sin auth | Exposición innecesaria de datos internos | Reconocimiento/fuga menor | Eliminar o proteger endpoint de diagnóstico | P1 |
| HMAC sync Payload→API | Implementado (base) | `hmac-auth.guard.ts`, `cms/src/sync/nestjs-sync.ts` | Firma HMAC-SHA256, ventana ±300s, comparación timing-safe; secreto desde env | Replay dentro de ventana; ausencia de nonce/idempotency token | Reprocesamiento eventual (mitigado por upserts) | Añadir nonce/idempotency key y logging de correlación; mantener upserts | P2 |
| Anti-replay / idempotencia | Parcial | HMAC ventana temporal; upserts por `payloadId` en servicios | Idempotencia funcional en upsert, pero no idempotency store para eventos | Repetición aceptada en ventana | Efectos duplicados no deseados en operaciones no estrictamente idempotentes | Formalizar claves de evento y deduplicación persistente | P2 |
| Validación de entradas | Parcial | `main.ts` importa `ValidationPipe` pero no lo configura; DTOs son interfaces TS; controllers hacen checks manuales | No hay validación runtime automática de tipos/formato/rangos | Payloads malformados o campos inesperados | 400/500 inconsistentes, riesgo de mass assignment lógico | Habilitar `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`) y DTOs class-validator | P0/P1 |
| Sanitización / mass assignment | Parcial | Servicios construyen objetos explícitos en varios casos (`buildCreateInput`, `updateData`) | Mitigación parcial manual; no uniforme en todos los módulos | Campos no previstos podrían pasar en endpoints sin filtro | Integridad de datos comprometida | Estandarizar DTOs + mapeo explícito en todos los módulos | P1 |
| SQL Injection | Riesgo bajo | Uso Prisma en servicios; `$queryRaw` solo en health `SELECT 1` literal | No se observan consultas SQL concatenadas con input usuario | Bajo | Bajo | Mantener Prisma parametrizado; prohibir raw SQL no parametrizado | P3 |
| XSS | Parcial | Web React/Next; producto detalle renderiza description como texto (`ProductDetailTabs`) | No se observó `dangerouslySetInnerHTML`; RichText se aplana a texto | Riesgo residual en futuros componentes | XSS almacenado si se introduce render HTML inseguro | Mantener escaping por defecto y sanitizar si se renderiza HTML/RichText | P2 |
| CSRF | Parcial / no aplicable en gran parte | API stateless con headers API key/HMAC; no cookies de sesión API | No se identificó flujo cookie-based vulnerable en API | Bajo actual | Bajo | Revisar si se agregan cookies/sesiones en storefront/admin API | P3 |
| Manejo de secretos | Parcial | `.env.example` sin secretos; `payload.config.ts` exige `PAYLOAD_SECRET`; `main.ts` exige secretos en prod | Existen `.env` y logs en workspace; no se inspeccionaron valores | Exposición accidental por manejo operativo | Compromiso de credenciales | Asegurar `.gitignore`, rotación, secret manager en prod; limpiar logs sensibles | P1 |
| CORS | Parcial | `main.ts` configura origins desde `CORS_ORIGINS` o localhost defaults | Fallback localhost puede quedar en entornos mal configurados | Llamadas cross-origin no deseadas en dev/staging | Exposición a consumo indebido | Endurecer por entorno y fallar en prod si config inválida | P2 |
| Cabeceras de seguridad | No implementado | No Helmet en `main.ts`; no CSP explícita visible en web | Faltan headers estándar (CSP, X-Frame-Options, etc. según plataforma) | Clickjacking/MIME sniffing/huella | Endurecimiento insuficiente | Agregar Helmet en API y headers/CSP en web (compatible con Next) | P2 |
| Rate limiting / abuso | No implementado | No `@nestjs/throttler` ni middleware equivalente | Endpoints públicos y de sync sin límite | Fuerza bruta / scraping / DoS lógico | Degradación/caída | Throttling por IP/clave y límites específicos en sync/admin | P1 |
| Manejo de errores y logging | Parcial | Filtros por defecto Nest; logs `Logger` en servicios; parser silencia JSON inválido | Errores pueden ser inconsistentes; parse error se oculta | Dificulta detección de ataques y debugging | Observabilidad baja | Estandarizar exception filter, logs estructurados y correlation IDs | P2 |
| Seguridad de sesiones/cookies (CMS) | Parcial | Payload auth habilitado (`Users` auth true), secreto obligatorio | No se verificaron cookies/CSRF settings de Payload en runtime | Depende de defaults/config de despliegue | Riesgo medio si se despliega mal | Verificar cookies `Secure/HttpOnly/SameSite` y HTTPS en prod | P2 |
| Dependencias vulnerables | No verificado | `pnpm-lock.yaml` existe; no se ejecutó auditoría | Sin evidencia de CVEs actuales | Vulnerabilidades conocidas no detectadas | Exposición evitable | Ejecutar `pnpm audit`/SCA en CI (solo lectura en pipeline) | P1 |
| Docker/infra hardening | Parcial | DB bound a `127.0.0.1:5433`; sin Dockerfiles apps | No hay hardening app containers ni red/profiles prod | Configuración insegura al desplegar | Exposición de servicios | Definir Dockerfiles no-root, secrets manager, redes privadas, TLS | P1 |
| Archivos sensibles en repo | Riesgo parcial | `.env` existe en raíz (contenido no leído); logs `cms-logs.txt`, `next-dev.log` versionables | Posible presencia de secretos/config local | Fuga accidental | Compromiso operativo | Validar `.gitignore`, limpiar artefactos y rotar secretos si hubo exposición | P1 |

## Controles positivos observados
- HMAC con timestamp y `timingSafeEqual` (`HmacAuthGuard`).
- API key admin con comparación timing-safe y rechazo si no está configurada.
- `PAYLOAD_SECRET` obligatorio al iniciar CMS.
- CORS con allowlist por env (sin `*`).
- DB PostgreSQL expuesta solo a loopback en docker-compose.
- Media CMS restringida a imágenes JPEG/PNG/WebP.

## Limitaciones de la auditoría de seguridad
- Sin pruebas dinámicas (DAST), sin fuzzing, sin revisión de headers reales en entorno desplegado.
- Sin auditoría de dependencias ejecutada.
- Sin revisión de configuración AWS/IAM/WAF/Secrets Manager (no hay IaC en repo).
- No se validó configuración TLS/cookies reales de Payload en ejecución. 
