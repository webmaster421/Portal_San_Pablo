# 08 - Calidad del código y mantenibilidad

## Estado
**Parcial / mixto.** Hay base TypeScript y cierta modularidad, pero con deuda técnica en validación, consistencia de contratos, pruebas y limpieza operativa.

## Evaluación

| Elemento | Estado | Evidencia | Hallazgo | Riesgo | Impacto | Recomendación | Prioridad |
|---|---|---|---|---|---|---|---|
| TypeScript | Implementado | `tsconfig.json` en apps, TS en API/CMS/Web | Uso transversal de TS | Medio | Tipado no estricto uniforme | Revisar `strict`/reglas por app y activar checks en CI | P2 |
| Estructura modular API | Implementado | módulos por dominio en `apps/api/src/*` | Separación razonable controller/service/module | Bajo | Escalable con disciplina | Mantener boundaries y contratos por módulo | P3 |
| DTOs/validación runtime | Parcial | DTOs interface en productos; validación manual | No hay class-validator/ValidationPipe | Alto | Errores en runtime y contratos ambiguos | Migrar a DTOs runtime + ValidationPipe global | P1 |
| Reutilización frontend | Parcial | componentes `catalog/`, `home/`, `layout/`, `product/` | Existe reutilización, pero también duplicación (header/footer en PDP) | Medio | Inconsistencia UI y costo de cambio | Unificar layout público y componentes compartidos | P2 |
| Manejo de errores | Parcial | try/catch y excepciones Nest en varios puntos | Patrones inconsistentes; fallbacks silenciosos en web | Medio | Bugs ocultos | Estandarizar manejo de errores y observabilidad | P2 |
| Lint/format | Parcial | scripts lint en apps; eslint config en web/cms; no eslint config visible en API | Cobertura desigual por app | Medio | Deuda acumulada | Definir baseline lint/format homogénea en monorepo | P2 |
| Pruebas unitarias API | Parcial | specs en products/sync/banners/tags/health | Cobertura puntual (no total) | Medio | Regresiones | Medir cobertura y ampliar casos críticos | P1 |
| Pruebas integración/E2E | No verificado / no evidente | No carpetas e2e dedicadas; scripts API solo jest | Sin evidencia de e2e web/API-CMS | Alto | Regresiones de flujo no detectadas | Añadir e2e para sync, catálogo y PDP | P1 |
| Documentación técnica | Parcial/ buena base SDD | `docs/architecture/*`, `docs/seo-fase-0/*`, READMEs mínimos | Arquitectura documentada; docs operativas limitadas | Medio | Onboarding/operación difíciles | Mantener ADRs y runbooks de despliegue/sync | P2 |
| Deuda técnica visible | Media | TODO/auth pendiente en products controller (comentario), duplicidad sync categorías, endpoint backend-check | Señales de código de transición | Medio | Complejidad creciente | Registrar y priorizar deuda en backlog técnico | P2 |
| Artefactos/ruido en repo | Riesgo | `cms-logs.txt`, `next-dev.log`, `dashboard-esqueleto.html`, `.env` en raíz | Mezcla de artefactos locales con código | Bajo/Medio | Confusión y riesgo de fuga | Limpiar/ignorar artefactos no productivos | P2 |
| Consistencia de contratos | Parcial | Tipos web manuales; respuestas API no tipadas/OpenAPI | Contratos implícitos | Medio/Alto | Drift entre front y back | OpenAPI + tipos compartidos o generación de cliente | P1 |

## Hallazgos concretos
- **Validación manual repetida** en controllers (parseo de números/listas) en vez de pipes/DTOs reutilizables.
- **Duplicidad de rutas** para sync de categorías (`categories.controller.ts` y `category-sync.controller.ts`).
- **Comentarios desactualizados** (ej. `products.controller.ts` indica que no existe auth, pero sí existe `AdminApiKeyGuard`).
- **Falta de paginación** en `findAll` de productos.
- **Frontend con lógica de negocio UI+datos** en home cliente y PDP hace fetch masivo para relacionados.

## Pruebas observadas (inventario)
- `apps/api/src/products/products.controller.spec.ts`
- `apps/api/src/products/sync/sync.controller.spec.ts`
- `apps/api/src/products/sync/sync.service.spec.ts`
- `apps/api/src/banners/banners.service.spec.ts`
- `apps/api/src/tags/tags.service.spec.ts`
- `apps/api/src/tags/tags.sync.security.spec.ts`
- `apps/api/src/health/health.controller.spec.ts`

**No verificado:** cobertura, ejecución actual, pruebas CMS/Web.

## Recomendaciones
1. **P1:** ValidationPipe + DTOs class-validator en todos los endpoints.
2. **P1:** suite mínima E2E (sync CMS->API->Web, PDP, catálogo filtrado).
3. **P1:** contrato OpenAPI y alineación de tipos frontend.
4. **P2:** estandarizar lint/format/typecheck en CI para las 3 apps.
5. **P2:** eliminar endpoints/artefactos de debug y comentarios obsoletos. 

## Limitaciones
- No se ejecutaron `lint`, `test`, `build` ni análisis de cobertura.
- No se revisó historial git completo para tendencias de deuda. 
