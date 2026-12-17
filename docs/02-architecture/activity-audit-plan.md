# Plan de registro de actividad y auditoría

## Objetivo

Observar el uso funcional del MVP sin confundir telemetría, auditoría de seguridad y respaldo transaccional, y sin depender de la corta retención de logs de plataforma disponible en Supabase Free.

## Tres registros con responsabilidades distintas

| Registro | Propósito | Escritura | Lectura |
| --- | --- | --- | --- |
| `backup.change_journal` | Reconstruir cambios `INSERT`, `UPDATE` y `DELETE` para incrementales | triggers de PostgreSQL, en la misma transacción | proceso privado de respaldo |
| `audit_logs` | Evidenciar decisiones sensibles y administrativas | RPC de negocio del servidor, de forma atómica | administración autorizada |
| `activity_events` | Conocer módulos visitados y aperturas funcionales relevantes | RPC best-effort desde la app autenticada | RPC administrativo paginado |

`activity_events` no demuestra que una operación de negocio se completó. La evidencia autoritativa sigue siendo el dato de negocio y, cuando corresponde, `audit_logs`.

## Flujo funcional

```text
Ruta autenticada
  → clasificación local a módulo/acción/pantalla
  → RPC record_activity_event
  → valida cuenta activa y valores permitidos
  → suprime duplicado de 60 s y aplica límite horario
  → activity_events
```

La aplicación transforma rutas dinámicas como `/worker/<id>` a `worker_detail`; nunca envía el identificador. Los fallos del RPC se descartan localmente para no bloquear la experiencia.

## Seguridad y privacidad

- `auth.uid()` y `now()` son definidos por PostgreSQL.
- No existe acceso directo para `anon` o `authenticated`.
- No hay un campo JSON libre.
- No se registran textos, mensajes, consultas, correos, teléfonos, direcciones ni coordenadas.
- Las listas de módulos, acciones y pantallas son cerradas mediante restricciones de base de datos.
- La consulta administrativa usa límite de 1 a 200 y cursor completo.

## Compatibilidad con Supabase Free

Los logs de plataforma no se usan como historial funcional porque su retención en Free es corta y puede reducirse si el sistema de logs entra en modo degradado. El registro propio conserva únicamente eventos estructurados y de bajo volumen. La supresión de duplicados y el techo de 300 eventos por perfil y hora reducen escritura y almacenamiento.

No se activa PGAudit para navegación: esa extensión observa actividad SQL y puede registrar información sensible o aumentar el volumen, pero no conoce el concepto de pantalla o módulo móvil.

## Retención

La duración de conservación de `activity_events` todavía requiere una decisión académica y legal. Hasta aprobarla, no se programa purga automática. El volumen deberá vigilarse en Supabase; una futura política deberá especificar plazo, responsable, exportación si corresponde y evidencia de eliminación.

## Operación

1. Verificar semanalmente crecimiento de filas y tamaño de índices durante la etapa piloto.
2. Investigar picos usando módulo, acción, plataforma y hora; nunca usar telemetría como prueba única de fraude.
3. Consultar `audit_logs` para decisiones sensibles y tablas de negocio para estados reales.
4. Mantener `activity_events` fuera del incremental `backup.change_journal` para evitar registrar la telemetría de la telemetría; el esquema sí queda incluido en el full lógico semanal.

## Fuentes oficiales

- Supabase. *Pricing*. https://supabase.com/pricing
- Supabase. *Manage log usage*. https://supabase.com/docs/guides/platform/manage-your-usage/logs-query
- Supabase. *PGAudit: Postgres Auditing*. https://supabase.com/docs/guides/database/extensions/pgaudit
- Supabase. *Row Level Security*. https://supabase.com/docs/guides/database/postgres/row-level-security
