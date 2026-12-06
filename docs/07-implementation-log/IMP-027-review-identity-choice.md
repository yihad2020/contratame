# IMP-027 — Reseñas con nombre o anónimas (Fase 2)

- **Fecha:** 2026-11-20
- **Módulo:** `MOD-09` · **Decisión:** `ADR-002`
- **Requisitos:** `RF-141..RF-145`, `RNF-089`; enmiendas `RNF-051`, `RF-080`
- **Pruebas:** `TEST-530..TEST-556`

## Cambios

- Migración `20261121020000_review_identity_choice.sql`: columna `is_anonymous` (filas existentes con nombre), `private.review_public_display_name`, recreación de `create_booking_review` y `get_my_booking_review`, reemplazo de `get_public_worker_reputation`, `get_admin_review_identity` y ajuste de `private.notification_navigation_target` para no enlazar reseñas anónimas.
- Móvil: tipos, modelo (`reviewIdentityOptions`, `publicReviewerLabel`), selector en `BookingReviewScreen`, `ReviewCard` con identidad, `BookingDetailScreen` usa la variante correcta.
- Pruebas pgTAP existentes actualizadas a la nueva firma (`mod09`, `mod10`, `mod11`) y `columns_are` de `reviews`.

## Decisiones conservadoras

- Cuenta del autor no activa → «Cliente de Contrátame!» en lugar de su nombre.
- Fecha de reseña anónima truncada al día en la salida pública.
- El panel administrativo no tiene aún una pantalla de reseñas; el contrato `get_admin_review_identity` queda disponible para moderación.

## Validación

pgTAP escrito, **no ejecutado**. Ver resultados móviles en la entrega final.
