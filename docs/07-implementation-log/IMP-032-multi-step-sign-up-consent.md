# IMP-032 — Registro por pasos y aceptación versionada

- Fecha: 2026-11-21
- Fase: 7 de 7
- Módulos: `MOD-01` (registro), `MOD-14` (documentos legales)
- Requisitos: RF-177..RF-184, RNF-099..RNF-100
- Pruebas: TEST-690..TEST-719

## Cambios

- Migración `supabase/migrations/20261121060000_legal_consent.sql` y prueba `supabase/tests/database/legal_consent.test.sql` (plan 16).
- Móvil: `src/modules/auth/sign-up/` (flujo y asistente), `sign-up.tsx` monta el asistente, `auth-context.tsx` (`signUp` con aceptación versionada, `deferVerification`, `finishSignUp`, `EmailAlreadyRegisteredError`), `legal-config.ts` (`currentLegalVersions`), `legal-service.ts`.

## Decisiones conservadoras

- Sin sesión hasta confirmar el correo, la aceptación viaja en los metadatos del alta y un trigger la registra con la hora del servidor; solo versiones conocidas.
- El alta no se bloquea si faltan los metadatos (clientes antiguos); quedan sin aceptación registrada y pueden aceptar en la app con `accept_current_legal_documents`.
- La pantalla de re-aceptación al publicar una versión nueva queda pendiente (el servicio y la RPC ya existen).
- Correo ya registrado: Supabase devuelve un usuario sin identidades; la app lo informa y vuelve a «Datos de acceso».

## Validación

- Móvil: typecheck, lint (0 errores, 1 advertencia previa) y Jest pasan.
- Base de datos: NO EJECUTADA (sin Supabase CLI ni Docker).
- Manual: no realizada.
