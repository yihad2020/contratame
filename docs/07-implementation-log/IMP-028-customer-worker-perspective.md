# IMP-028 — Perspectiva cliente / trabajador

- Fecha: 2026-11-21
- Fase: 3 de 7
- Requisitos: RF-146..RF-150, RNF-090
- Decisión: ADR-003
- Pruebas: TEST-560..TEST-579

## Cambios

- Migración `supabase/migrations/20261121030000_worker_perspective_eligibility.sql` (ver ADR-003).
- Prueba `supabase/tests/database/worker_perspective_eligibility.test.sql` (plan 18, con casos negativos).
- Móvil: nuevo módulo `src/modules/perspective/`; `PerspectiveProvider` en `app/(app)/_layout.tsx`; selector en Inicio; `ServiceRequestsScreen` y `BookingsScreen` sin par de pestañas; el aviso de Inicio filtra por el modo.

## Validación

- Móvil: typecheck, lint (0 errores, 1 advertencia previa) y Jest pasan.
- Base de datos: `supabase db reset` y `supabase test db` NO EJECUTADOS (sin Supabase CLI ni Docker, por decisión del usuario).

## Pendiente manual

- Probar el selector en un dispositivo, la reversión tras una suspensión con la app abierta y los enlaces a avisos de trabajador en modo cliente.
