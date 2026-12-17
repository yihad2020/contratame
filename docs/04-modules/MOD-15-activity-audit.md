# MOD-15 — Registro de actividad y auditoría

## Objetivo

Registrar navegación funcional mínima del usuario y preservar la separación respecto de la auditoría sensible y la bitácora de respaldo.

## Alcance implementado

- Clasificación de rutas autenticadas en módulos, pantallas y acciones cerradas.
- Registro best-effort de visitas, detalles y formularios iniciados.
- Actor, fecha y validaciones definidos por PostgreSQL.
- Consulta administrativa paginada sin correo, teléfono ni contenido privado.
- Panel administrativo con filtros por módulo, acción y perfil, páginas de 50 eventos y estados vacíos o de error explícitos.
- Supresión de duplicados y límite horario compatibles con Supabase Free.

## Exclusiones

- Analítica comercial avanzada, perfiles conductuales o seguimiento publicitario.
- Registro de texto libre, ubicación exacta, mensajes o búsquedas.
- Sustituir `audit_logs`, las tablas de negocio o `backup.change_journal`.
- Política automática de retención, pendiente de una decisión posterior.

## Datos y contratos

- Tabla: `activity_events`.
- Escritura: `record_activity_event(...)`.
- Lectura: `admin_list_activity_events(...)`.

## Trazabilidad

`RF-186..RF-190`, `RNF-105..RNF-111` → `MOD-15` → migración `20261208010000_activity_audit_log.sql` → `TEST-723..TEST-738` → `IMP-054`, `IMP-055`.
