# IMP-025 — Verificación gratuita del trabajador

- **Fecha:** 2026-11-20
- **Tipo:** corrección de modelo de negocio (móvil, panel, base de datos y documentación)
- **Decisión:** `ADR-001`
- **Supera:** la certificación pagada de `MOD-13` / `IMP-015` en la interfaz activa

## Regla implementada

- Crear un perfil laboral y la revisión administrativa son gratuitos.
- Un trabajador está verificado cuando su cuenta está activa y `worker_profiles.approval_status = 'approved'`.
- La verificación es gratuita, no tiene precio y no vence. La aprobación de `MOD-03` es la acción autoritativa de verificación; su flujo de aprobación y rechazo no cambió.
- Los perfiles públicos aprobados muestran un check verde con la etiqueta «Trabajador verificado». Nunca se muestra «Certificado», «Premium» ni «Pago verificado», ni se sugiere una garantía de calidad.
- Borradores, perfiles pendientes, rechazados o suspendidos y cuentas no activas nunca muestran verificación.
- Premium sigue diferido a la versión 2 (opcional, Bs 50 mensuales) y nunca concede aprobación, verificación, reputación ni moderación favorable. No se implementaron pagos, suscripciones, comisiones ni proveedores de pago.

## Base de datos

Migración nueva y no destructiva `supabase/migrations/20261120010000_free_worker_verification.sql`:

1. `public.get_public_worker_verifications(uuid[])` → `(worker_id uuid, is_verified boolean)`. `SECURITY DEFINER`, `search_path = ''`, solo usuarios autenticados activos, de 1 a 50 ids sin nulos. Devuelve filas solo para trabajadores públicamente elegibles (`private.is_publicly_eligible_worker`) y deriva `is_verified` de `approval_status = 'approved'` y `account_status = 'active'`. No lee `certification_memberships` ni expone historial de aprobación, identidad del administrador, notas, ubicación privada o campos internos de la cuenta.
2. `revoke all ... from public, anon, authenticated` sobre las siete RPC heredadas: `get_my_worker_certification_state`, `request_worker_certification`, `get_public_worker_certifications`, `list_admin_certification_requests`, `get_admin_certification_request`, `approve_certification_request` y `reject_certification_request`. Las funciones se conservan sin `DROP`.
3. Trigger `certification_memberships_block_new_rows` (`BEFORE INSERT`, función `private.block_legacy_certification_membership_insert()`) que impide nuevas filas heredadas por cualquier vía.
4. Comentarios `LEGACY` en la tabla y en las siete funciones.
5. No se eliminaron tablas, funciones ni filas; no se editaron migraciones anteriores; RLS y los `revoke` de la tabla se mantienen. `get_public_worker_profile` y `search_marketplace_workers` no cambian.

El historial de `certification_memberships` se conserva temporalmente. Su retiro o archivo definitivo requerirá una migración propia y revisada.

## Móvil

- Nuevo módulo `src/modules/verification/` (servicio, modelo y tipos) que consulta `get_public_worker_verifications` en lotes de hasta 50 ids.
- Resultados de Explorar y perfil público usan el nuevo contrato; se eliminó `certification_expires_at` de los tipos.
- `PublicWorkerProfileScreen` y `MarketplaceResultCard` muestran «Trabajador verificado» con el ícono verificado en `colors.success`.
- «Mi perfil» ya no muestra la fila «Certificación»; las filas de navegación se extrajeron a `src/modules/profile/profile-menu.ts`.
- `app/(app)/certification.tsx` redirige a `/(app)/worker-onboarding/status`, de modo que los enlaces antiguos fallan de forma segura.
- `WorkerStatusScreen` indica que la aprobación incluye la verificación gratuita del trabajador, sin pagos ni vencimiento.
- Se eliminó `src/modules/certification/` (pantalla, servicio, modelo, errores, tipos y su prueba).

## Panel administrativo

- «Certificaciones» se retiró de la navegación; los ítems viven en `src/lib/navigation.ts`.
- `/certifications` y `/certifications/[membershipId]` redirigen a `/worker-approvals`.
- Se eliminaron `app/actions/certifications.ts`, `lib/certification.ts`, `lib/certification-types.ts`, `lib/certifications.ts` y `lib/certification.test.ts`.
- La confirmación de aprobación aclara que aprobar es gratuito e incluye la verificación del trabajador.

## Terminología

Los textos visibles de la app móvil (incluido el permiso de ubicación de `app.json`) y del panel reemplazan el término anterior por «trabajador», «perfil laboral», «datos laborales» o «información laboral», revisando concordancia frase por frase. Esto incluye solo textos de solicitudes, cotizaciones, contrataciones, reseñas y reportes, sin cambios de lógica. Los identificadores técnicos (`professional_bio`, `ProfessionalStep`, `professional_profile`, tablas y columnas) no cambian.

## Pruebas

- pgTAP nuevo `supabase/tests/database/free_worker_verification.test.sql` (31 aserciones): aprobado → verificado; pendiente, rechazado, suspendido, borrador y cuenta suspendida → no verificado; sin dependencia de membresías; sin precio ni vencimiento; sin datos privados; RPC heredadas cerradas; trigger de guarda; historial preservado.
- `supabase/tests/database/mod13_certification.test.sql` pasa a ser una suite legada (32 aserciones) que conserva las comprobaciones estructurales y verifica el cierre del flujo.
- Jest: `verification-model.test.ts` y `profile-menu.test.ts` (sin fila de certificación); pruebas existentes actualizadas a la nueva terminología.
- Vitest: `navigation.test.ts` (sin «Certificaciones»).

## Validación

| Comando | Resultado |
|---|---|
| Móvil `npm run typecheck` | OK |
| Móvil `npm run lint` | OK (0 errores; 1 advertencia previa en `device-security.test.ts`, sin cambios) |
| Móvil `npx jest --runInBand` | 24 suites, 203 pruebas OK |
| Panel `npm run typecheck` | OK |
| Panel `npm run lint` | OK |
| Panel `npm test` | 3 archivos, 8 pruebas OK |
| Panel `npm run build` | OK (con variables públicas locales de prueba) |
| `git diff --no-index --check` | OK |
| `supabase db reset`, `supabase db lint`, pgTAP | **No ejecutado** (sin Supabase CLI ni Docker en el entorno); SQL revisado manualmente contra las migraciones previas |

Pendiente: ejecutar `supabase db reset` y `supabase test db` localmente antes de cualquier despliegue, y la prueba manual en Android.
