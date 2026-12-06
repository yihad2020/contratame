# IMP-026 — Aviso accionable en Inicio (Fase 1)

- **Fecha:** 2026-11-20
- **Módulo:** `MOD-11`
- **Requisitos:** `RF-136..RF-140`, `RNF-087..RNF-088`
- **Pruebas:** `TEST-500..TEST-524`

## Cambios

- Migración `supabase/migrations/20261121010000_actionable_notifications.sql` (aditiva):
  - `start_booking` y `request_booking_completion` reemplazadas con el mismo cuerpo; solo cambia el texto «El profesional…» → «El trabajador…». Las filas históricas con el texto exacto se normalizan.
  - Trigger `quotes_notify_quote_sent` → `private.notify_quote_sent()` (cliente de la solicitud; tipo `quote_sent`, destino `service_request`).
  - Trigger `worker_profiles_notify_approval_decision` → `private.notify_worker_approval_decision()` (`worker_profile_approved` / `worker_profile_rejected`, destino `worker_profile`). No modifica las RPC de MOD-03.
  - `private.notification_navigation_target()` y reemplazo de `list_my_notifications` / `list_my_notifications_after` con el mismo contrato de 10 campos.
- Móvil: `notification-attention.ts`, `use-home-attention.ts`, `components/HomeAttentionBanner.tsx`; Inicio usa el aviso y su contador; el centro de notificaciones muestra un aviso cuando llega desde un destino no disponible.
- Texto: `worker-onboarding/step/[step].tsx` dice «perfil laboral».

## Decisiones conservadoras

- No se creó una notificación «Califica tu experiencia»: el cliente confirma la finalización en el mismo booking, donde ya aparece la acción de reseña. Inventar un evento propio no aporta información nueva.
- Los títulos con nombre («Miguel respondió…») no se usan porque el contrato no expone nombres y no se amplió por privacidad.

## Validación

- Móvil: TypeScript, ESLint y Jest (ver resultados de la entrega final).
- pgTAP: escrito, **no ejecutado** (sin Supabase CLI ni Docker).
