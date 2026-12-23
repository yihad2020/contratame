# Contrátame! — Pruebas

Esta sección contiene la estrategia, los casos de prueba y la evidencia de validación del proyecto.

## Planes disponibles

- `MOD-01-test-plan.md` — Plan de pruebas para `MOD-01 — Autenticación y perfiles de usuario`.
- `MOD-02-test-plan.md` — Plan de pruebas para `MOD-02 — Perfil profesional y onboarding del trabajador`.
- `MOD-03-test-plan.md` — Plan de pruebas para `MOD-03 — Aprobación administrativa de trabajadores`.
- `MOD-04-test-plan.md` — Plan y cierre de pruebas de `MOD-04 — Marketplace / Explorar`, completo y validado.
- `MOD-05-test-plan.md` — Plan de pruebas de `MOD-05 — Perfil público del trabajador`.
- `MOD-06-test-plan.md` — Plan de pruebas de `MOD-06 — Solicitudes directas de servicio`.
- `MOD-07-test-plan.md` — Plan de pruebas de `MOD-07 — Cotizaciones, revisiones y aceptación`.
- `MOD-08-test-plan.md` — Plan de pruebas de `MOD-08 — Ciclo de vida de la contratación`.
- `MOD-09-test-plan.md` — Plan de pruebas de `MOD-09 — Reseñas`.
- `MOD-10-test-plan.md` — Plan de pruebas de `MOD-10 — Chat / Mensajería en tiempo real`.
- `MOD-11-test-plan.md` — Plan de pruebas de `MOD-11 — Notificaciones`.
- `MOD-12-test-plan.md` — Plan de pruebas de `MOD-12 — Favoritos, Reportes y Moderación Administrativa`.
- `MOD-13-test-plan.md` — Plan histórico de `MOD-13 — Certificación de trabajadores`, superado por `IMP-025`.
- `MOD-15-test-plan.md` — Actividad funcional minimizada, permisos, duplicados y consulta administrativa (`TEST-723..TEST-735`).
- `MOD-16-test-plan.md` — Estadísticas administrativas agregadas, privacidad, permisos y cálculos (`TEST-746..TEST-764`).
- Verificación gratuita del trabajador (`IMP-025`) — pgTAP `supabase/tests/database/free_worker_verification.test.sql`, suite legada `mod13_certification.test.sql` y pruebas Jest/Vitest descritas en `docs/07-implementation-log/IMP-025-free-worker-verification.md`.
- `FINAL-E2E-TEST-PLAN.md` — Recorrido E2E integral y checklist Android físico pendiente de ejecución.
- `FINAL-SECURITY-TEST-PLAN.md` — Auditoría final de RLS, RPC, privacidad, concurrencia, realtime, sesión, admin y Storage.

## Convención inicial

- Casos de prueba: `TEST-XXX`.
- Cada caso deberá enlazarse con uno o más requisitos `RF-XXX` o `RNF-XXX`.
- Los resultados y evidencias de `MOD-01` se registran en `IMP-001`; las integraciones no ejecutables deben permanecer explícitas.
- `MOD-02` utiliza `TEST-026..TEST-053`; sus resultados se registran en `IMP-003`.
- `MOD-03` utiliza `TEST-054..TEST-079`; sus resultados se registran en `IMP-005`.
- `MOD-04` utiliza `TEST-080..TEST-109`; sus resultados se registran en `IMP-006`.
- `MOD-05` utiliza `TEST-110..TEST-139`; sus resultados se registran en `IMP-007`.
- `MOD-06` utiliza `TEST-140..TEST-179`; sus resultados se registran en `IMP-008`.
- `MOD-07` utiliza `TEST-180..TEST-219`; sus resultados se registran en `IMP-009`.
- `MOD-08` utiliza `TEST-220..TEST-259`; sus resultados se registran en `IMP-010`.
- `MOD-09` utiliza `TEST-260..TEST-299`; sus resultados se registran en `IMP-011`.
- `MOD-10` utiliza `TEST-300..TEST-349`; sus resultados se registran en `IMP-012`.
- `MOD-11` utiliza `TEST-350..TEST-399`; sus resultados se registran en `IMP-013`.
- La ampliación push Android de `MOD-11` utiliza `TEST-765..TEST-784`; su evidencia se registra en `IMP-064`.
- `MOD-12` utiliza `TEST-400..TEST-449`; sus resultados se registran en `IMP-014`.
- `MOD-13` utiliza `TEST-450..TEST-499`; sus resultados se registran en `IMP-015`.
- `MOD-14` utiliza `TEST-620..TEST-659`; sus resultados se registran en `IMP-030`.
- `MOD-15` utiliza `TEST-723..TEST-735`; sus resultados se registran en `IMP-054`.
- `MOD-16` utiliza `TEST-746..TEST-764`; sus resultados se registran en `IMP-059`.
- El hardening transversal final conserva esos IDs y registra sus pruebas/evidencia en `IMP-016`, sin crear un módulo funcional nuevo.
# Cobertura adicional

- `MOD-17-test-plan.md` — `TEST-765..TEST-781`, excepciones de contratación y moderación.
