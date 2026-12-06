# IMP-016 — Hardening E2E final

**Estado:** AUTOMATED VALIDATION COMPLETE / MANUAL ANDROID E2E DEFERRED
**Fecha:** 2026-10-26
**Rama:** `hardening/e2e-final`

## Trazabilidad

`RF-001..RF-135`, `RNF-001..RNF-086` → `MOD-01..MOD-13` → hardening transversal → `FINAL-E2E-TEST-PLAN.md` / `FINAL-SECURITY-TEST-PLAN.md` → migración `20261026010000_final_hardening.sql` → pgTAP/Jest/regresión completa → `IMP-016`.

No se agregó funcionalidad, entidad, estado ni regla de negocio.

## Cambios aplicados

- Se cerró la lectura excesiva de `worker_approval_requests`: el owner ya no consulta filas crudas con reviewer/notas; obtiene únicamente el último motivo propio por `get_my_latest_worker_rejection_reason()`.
- Se retiró la política admin amplia sobre `profiles`. El panel obtiene identidad mínima con `get_admin_worker_identities(uuid[])`, admin-only, limitada a perfiles con historial y lotes de 1–50.
- Admin procesa los lotes sin exponer teléfono, avatar o estado de cuenta y conserva el flujo de aprobación existente.
- Mobile invalida hydrations Auth obsoletas, limpia contexto al salir/cambiar identidad y no permite que una respuesta tardía repueble datos anteriores.
- Notificaciones limpian datos al cambiar `profileId` y descartan respuestas/reconciliaciones de la identidad anterior.
- Se actualizaron consumidores y pruebas MOD-02/MOD-03 sin cambiar contratos públicos de aprobación/decisión ni el modelo congelado.

## Hallazgos

- `HIGH` corregido: carrera de restauración/logout con posible dato local cross-account.
- `MEDIUM` corregido: historial de aprobación owner demasiado amplio.
- `MEDIUM` corregido: lectura admin de columnas de perfil más amplia que identidad mínima.
- `MEDIUM` corregido: respuesta async de notificaciones reutilizable tras user-switch.
- `LOW` documentado: lista completa de revisiones de quote y cola admin de aprobaciones no paginadas por contrato actual.
- `INFORMATIONAL`: Android físico e integración funcional vinculada continúan pendientes.

El detalle de impacto/explotación/validación está en `FINAL-SECURITY-TEST-PLAN.md`.

## Pruebas agregadas/ajustadas

- `final_hardening.test.sql`: 20 aserciones de privilegios, RLS, privacidad, cuenta suspendida y contratos mínimos.
- `mod02_worker_onboarding.test.sql` y `mod03_admin_worker_approval.test.sql`: fixtures/assertions internas compatibles con la reducción de lectura raw.
- `auth-context.test.tsx`: dos regresiones para hydration tardía y callback de perfil obsoleto después de logout.
- Suites previas mantienen cobertura de actores, estados, stale/duplicados, privacidad, realtime y Storage.

## Validación

| Control | Resultado |
|---|---|
| Reset Supabase local | PASS; MOD-01..MOD-13 + hardening. |
| pgTAP | PASS; **14 archivos / 906 aserciones**. |
| Lint esquema `public,private` | PASS; `No schema errors found`. |
| Mobile TypeScript / ESLint | PASS. |
| Mobile Jest | PASS; **18 suites / 180 pruebas**. |
| Expo Doctor / dependencias / export web | PASS; Doctor **21/21**, dependencias alineadas y export completado. |
| Admin TypeScript / ESLint / Vitest / build | PASS; Vitest **3 archivos / 10 pruebas** y build Next.js de producción completo. |
| `git diff --check` | PASS. |
| `db push --dry-run` | PASS; listó solo `20261026010000_final_hardening.sql`; no desplegó. |
| Android físico | **NO EJECUTADO / DIFERIDO**. |

## Límites respetados

No se modificaron documentos congelados, entidades, estados, arquitectura, cancelaciones, pagos, push ni UX. No se usó `service_role`, no se desplegó remotamente y no se realizó commit/push. Los directorios/archivos ajenos `.tmp_*`, `outputs/`, `tmp/` y `rochi-guest-checkout-choice.php` permanecen sin tocar.
