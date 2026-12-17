# IMP-054 — Registro de actividad y auditoría

- Fecha: 2026-12-08
- Requisitos: RF-186..RF-190, RNF-105..RNF-111
- Módulo: MOD-15
- Decisión: ADR-005
- Migración: `20261208010000_activity_audit_log.sql`

## Implementación

Se añadió `activity_events` con escritura exclusiva mediante RPC, identidad y tiempo de servidor, valores permitidos, supresión de duplicados y límite horario. La app protegida clasifica las rutas a valores sin identificadores y envía el evento sin bloquear navegación. La lectura queda limitada a administradores mediante cursor y límite máximo de 200.

La implementación no modifica `backup.change_journal` ni `audit_logs`. El primero conserva cambios de filas para recuperación y el segundo evidencia decisiones sensibles del servidor.

## Privacidad

No se conserva correo, teléfono, coordenadas, contenido, parámetros de ruta ni metadatos libres. La tabla no tiene permisos directos para roles cliente.

## Validación

- TypeScript: pasa.
- ESLint del alcance modificado: 0 errores y 0 advertencias.
- Jest móvil: 61 suites y 410 pruebas aprobadas.
- `supabase db push --dry-run`: identifica únicamente `20261208010000_activity_audit_log.sql` y no modifica el proyecto remoto.
- `supabase db reset`: pasa en Docker desde una base limpia; aplica las 26 migraciones, incluida `20261208010000_activity_audit_log.sql`.
- pgTAP local: 25 archivos y 1.112 pruebas aprobadas; incluye `activity_audit.test.sql` y las regresiones de todos los módulos existentes.
- `supabase db lint` sobre `public`, `private` y `backup`: sin errores ni advertencias del esquema del proyecto.
- Prueba Android física: no requerida para el contrato; queda como comprobación posterior de eventos reales.
- Despliegue remoto: no realizado por esta implementación local.
