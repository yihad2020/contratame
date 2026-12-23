# IMP-055 — Panel administrativo de actividad funcional

**Fecha:** 2026-12-14  
**Módulo:** `MOD-15`  
**Requisitos:** `RF-188`, `RNF-105`, `RNF-106`, `RNF-109`  
**Base de datos:** reutiliza `admin_list_activity_events(...)`; no agrega migraciones

## Objetivo

Permitir que un administrador consulte el registro funcional minimizado ya implementado por MOD-15 sin acceder directamente a `activity_events` ni mezclarlo con la auditoría sensible o el journal de respaldos.

## Implementación

- Se agregó la ruta protegida `/activity` al panel y la entrada «Actividad» en la navegación administrativa.
- La consulta usa exclusivamente `admin_list_activity_events(...)`, que vuelve a comprobar el rol administrativo en PostgreSQL.
- La tabla presenta nombre visible, UUID de perfil, módulo, acción, pantalla normalizada, plataforma, versión y fecha en `America/La_Paz`.
- Los filtros compactos permiten seleccionar módulo, acción y un UUID válido. Los valores desconocidos no se envían al backend.
- La paginación usa el cursor compuesto `created_at + event_id`, solicita 51 filas y muestra 50 por página.
- Los estados de carga fallida y resultado vacío se muestran sin exponer detalles internos del error.
- No se muestran correo, teléfono, contenido, búsquedas, parámetros de ruta ni ubicaciones.

## Validación

| Control | Resultado |
| --- | --- |
| TypeScript del panel | Aprobado |
| ESLint del panel | Aprobado, 0 errores y 0 advertencias |
| Vitest del panel | 5 archivos, 17 pruebas aprobadas |
| Build Next.js de producción | Aprobado; ruta dinámica `/activity` generada |
| Migración remota MOD-15 | No aplicada en este registro |

## Límites

- La política automática de retención continúa pendiente y no se elimina actividad silenciosamente.
- El panel no sustituye `audit_logs`, `backup.change_journal` ni las tablas de negocio.
- La vista quedará operativa contra el proyecto remoto después de desplegar `20261208010000_activity_audit_log.sql`.
