# IMP-057 — Marcar todas las notificaciones como leídas

**Fecha:** 2026-12-15
**Módulo:** `MOD-11`
**Requisito:** `RF-192`
**Migración:** `20261215010000_mark_all_notifications_read.sql`

## Implementación

- `mark_all_my_notifications_read()` deriva el destinatario, exige cuenta activa y confirmada, y actualiza únicamente sus filas no leídas con un timestamp PostgreSQL común.
- La operación es idempotente, no acepta identidad ni tiempo desde el cliente y devuelve solo cantidad afectada y hora.
- Notificaciones muestra una acción secundaria solo cuando el contador canónico es mayor que cero, bloquea dobles toques y actualiza visualmente lista y contador.
- No se alteran contenido, navegación, retención, borrado ni canales de entrega.

## Validación

| Control | Resultado |
| --- | --- |
| TypeScript móvil | Aprobado |
| ESLint móvil | Aprobado, 0 errores |
| Jest | 61 suites y 411 pruebas existentes aprobadas; 3 pruebas nuevas del servicio aprobadas |
| Reset Supabase local | Aprobado; 28 migraciones aplicadas desde una base vacía |
| pgTAP completo | Aprobado; 26 archivos y 1.140 pruebas |
| Lint `public`, `private`, `backup` | Aprobado, sin errores |
| `git diff --check` | Aprobado; solo avisos informativos de finales de línea existentes |
| Dry-run remoto | Aprobado; propone únicamente `20261215010000_mark_all_notifications_read.sql`, sin aplicarla |

La migración permanece local y la interfaz no debe utilizarse contra producción hasta desplegar ese único archivo.
