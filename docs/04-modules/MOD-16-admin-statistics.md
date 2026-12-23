# MOD-16 — Estadísticas administrativas de la plataforma

**Estado:** Completo y validado localmente  
**Requisitos:** `RF-196..RF-201`, `RNF-114..RNF-118`  
**Pruebas:** `TEST-746..TEST-764`  
**Registro:** `IMP-059`

## Objetivo

Concentrar indicadores operativos que permitan observar si la plataforma crece, genera solicitudes, convierte solicitudes en contrataciones y concluye servicios con reputación registrada.

## Diseño

- `get_admin_platform_statistics()` realiza una única lectura agregada en PostgreSQL.
- La función exige `private.is_current_user_admin()` y devuelve `jsonb` sin filas de identidad.
- El panel Next.js valida el contrato antes de presentar cifras.
- Los gráficos se construyen con HTML y CSS del sistema existente; no se incorpora una dependencia de visualización.

## Indicadores

1. Usuarios nuevos durante las últimas ocho semanas.
2. Clientes con más de una solicitud.
3. Zonas públicas más demandadas.
4. Solicitudes de los últimos 30 días y total histórico.
5. Trabajadores aprobados y visibles.
6. Conversión de solicitudes a bookings.
7. Bookings completados y tasa de finalización.
8. Calificación promedio y cantidad de reseñas.
9. Categorías más demandadas y solicitudes por estado.

Las tasas describen registros del sistema, no garantizan calidad futura ni representan pagos procesados por Contrátame!.

## Privacidad y seguridad

La agregación de zona utiliza únicamente `service_requests.job_area_label`. No consulta `service_request_locations.exact_location`. La operación no devuelve nombres, identificadores de usuario, mensajes ni datos de contacto. Los roles `public` y `anon` no reciben ejecución; `authenticated` debe superar la comprobación administrativa dentro de PostgreSQL.

## Trazabilidad

`RF-196..RF-201`, `RNF-114..RNF-118` → `MOD-16` → migración `20261216010000_admin_platform_statistics.sql` → `TEST-746..TEST-764` → `IMP-059`.
