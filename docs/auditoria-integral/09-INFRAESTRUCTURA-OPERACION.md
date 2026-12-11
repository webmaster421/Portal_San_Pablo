# 09 - Infraestructura y operación

## Estado
**Entorno de desarrollo local parcialmente definido. Producción no implementada en repositorio.**

## Infraestructura verificada

| Elemento | Estado | Evidencia | Hallazgo | Riesgo | Impacto | Recomendación | Prioridad |
|---|---|---|---|---|---|---|---|
| Docker Compose | Parcial | `docker-compose.yml` | Solo servicio `postgres:16` con volumen y healthcheck | Apps sin contenedorización | Despliegue inconsistente | Definir compose stack dev/prod para api/cms/web + postgres | P1 |
| Dockerfiles apps | No implementado | No `apps/*/Dockerfile` | No hay imágenes de apps | No despliegue reproducible | Bloquea CI/CD productivo | Crear Dockerfiles multi-stage por app | P1 |
| Persistencia PostgreSQL | Implementado (local) | volumen `postgres_data` | Datos persisten en volumen local | Sin backups automáticos | Pérdida de datos ante fallo host | Backups programados + restore tests | P1 |
| Persistencia CMS SQLite/uploads | Parcial | `payload.db` en `apps/cms`, `uploads/media` | Persistencia local de archivos/DB CMS | No apto para multiinstancia/prod | Pérdida/fragmentación de contenido | Migrar a DB administrada + object storage (S3) | P1 |
| Variables de entorno | Parcial | `.env.example` por app; `.env` raíz existe | Plantillas presentes | Configuración manual propensa a error | Falla de arranque/seguridad | Secret manager y validación de env al boot | P1 |
| Redes/puertos | Parcial | Postgres solo en `127.0.0.1:5433`; apps en puertos locales | DB no expuesta públicamente (bien) | Puertos app no estandarizados | Confusión operativa | Definir matriz de puertos por entorno | P2 |
| Healthchecks | Parcial | `/api/v1/health` DB check; compose healthcheck postgres | Solo salud básica | No cubre CMS/web/sync | Detección tardía de fallas | Health/readiness/liveness por servicio | P2 |
| Logging | Parcial | `Logger` NestJS, `console.error` CMS sync | Logs básicos no estructurados | Difícil trazabilidad | MTTR alto | Logging JSON estructurado + correlación request/sync | P1 |
| Monitoreo/alertas | No implementado | No Prometheus/Grafana/APM/Sentry config | Sin observabilidad | Fallos silenciosos | Impacto comercial | Integrar métricas, errores y alertas (SLA sync/API) | P1 |
| Backups | No implementado | No scripts/jobs de backup | Sin política de respaldo | Pérdida de datos | Crítico ante incidente | Backups automáticos PG + CMS media + pruebas de restauración | P0/P1 |
| HTTPS/TLS | No implementado en repo | No proxy/certs config | TLS dependería del entorno externo | Tráfico inseguro si mal desplegado | Riesgo de interceptación | TLS en edge (ALB/CloudFront/Nginx) + HSTS | P1 |
| CDN | No implementado | No configuración CDN | Assets/imágenes servidos sin estrategia CDN | Latencia global alta | Peor UX/SEO | CDN para web/assets/media | P2 |
| CI/CD | No verificado / no implementado | No workflows `.github/` observados | Sin pipeline visible | Regresiones y despliegues manuales | Riesgo operativo | CI con lint/test/build + SCA + deploy controlado | P1 |
| Escalabilidad | Parcial | Monorepo modular; API stateless en principio | CMS SQLite y uploads locales limitan escalado | Cuello de botella | No HA | Separar estado (DB/obj storage), escalar web/api stateless | P1 |
| Recuperación ante fallos | Parcial | Reintentos sync en memoria; soft deletes | No DLQ/cola persistente | Pérdida de sincronizaciones | Inconsistencia de catálogo | Cola persistente/outbox + reconciliación programada | P1 |

## Entorno local vs producción

### Local (evidencia)
- `docker-compose.yml` para PostgreSQL.
- Scripts `dev` por app (`turbo`, `next dev`, `nest start --watch`).
- CMS usa SQLite local y `uploads/media`.
- Web permite imágenes desde `localhost:3001` en dev.

### Producción (esperada, no definida en repo)
- No se observan manifiestos IaC (Terraform/CloudFormation), Kubernetes, ECS, Nginx, ni pipelines.
- No hay configuración de dominios, certificados, WAF, secret manager, CDN, object storage.

## Recomendación de arquitectura operativa mínima (AWS, objetivo)
- **Web:** Next.js en entorno administrado (ECS/Fargate o Amplify/Vercel-equivalente empresarial) detrás de CDN.
- **API:** ECS/Fargate privado detrás de ALB, autoscaling, secrets en AWS Secrets Manager.
- **CMS:** servicio privado con DB administrada (no SQLite), media en S3 + CDN.
- **DB:** RDS PostgreSQL Multi-AZ, backups automáticos, PITR.
- **Observabilidad:** CloudWatch + alertas + tracing + error tracking.
- **Seguridad:** WAF, TLS, SG mínimos, IAM least privilege.

## Prioridades operativas
- **P0/P1:** backups + restore test + secret management.
- **P1:** Dockerfiles/CI/CD + logging/monitoring + TLS.
- **P1:** mover media/DB CMS a servicios administrados para producción. 

## Limitaciones
- No se auditó infraestructura real desplegada (AWS/cuentas/redes).
- No se verificaron costos, SLA ni runbooks operativos existentes fuera del repo. 
