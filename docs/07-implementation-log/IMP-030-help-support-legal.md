# IMP-030 — Centro de ayuda, consultas de soporte y borradores legales

- Fecha: 2026-11-21
- Fase: 5 de 7
- Módulo: `MOD-14`
- Requisitos: RF-158..RF-170, RNF-093..RNF-096
- Pruebas: TEST-620..TEST-659

## Cambios

- Migración `supabase/migrations/20261121050000_support_tickets.sql`: `support_tickets`, `support_ticket_messages`, trigger de ciclo de vida, RPC del dueño y de administración, notificación `support_ticket_updated`. Prueba `supabase/tests/database/support_tickets.test.sql` (plan 34, incluye casos negativos: categorías, longitudes, contexto ajeno, duplicado, límite diario, acceso ajeno, no admin, mensaje requerido, estado terminal, cuenta suspendida).
- Móvil: módulos `legal` y `support`, rutas públicas `/legal/terms` y `/legal/privacy`, centro de ayuda y temas, formulario/lista/detalle de consultas, grupo «Ayuda y soporte» en Mi perfil, enlaces legales en Iniciar sesión y Crear cuenta, destino de notificación `support_ticket`, íconos `help`, `document`, `shield`.
- Panel: `/support` y `/support/[ticketId]`, acción `updateSupportTicket`, `lib/support*.ts`, entrada «Soporte» en la navegación, estilos de estado y `select`.
- Documentación: requisitos, módulo y plan MOD-14; `docs/09-legal/fuentes-oficiales-bolivia.md`; propuesta `support_cases` marcada como superada.

## Decisiones conservadoras

- Sin adjuntos en las consultas (reduce el riesgo de datos sensibles); se documenta como pendiente.
- El panel usa la sesión del administrador y RPC que verifican `user_roles`; no hay clave service-role.
- Los valores legales desconocidos quedan `null` en un único archivo tipado y se muestran «Pendiente de definir»; los documentos se marcan como borrador.
- Solo se muestran números de emergencia verificados en policia.bo (110, 119); ambulancias y VDDUC no se muestran.
- DS 4732 se registró como no aplicable (preventa inmobiliaria). El anteproyecto de datos personales no se presenta como ley.

## Validación

- Móvil: typecheck, lint (0 errores, 1 advertencia previa) y Jest pasan.
- Panel: typecheck, lint, Vitest y build pasan.
- Base de datos: NO EJECUTADA (sin Supabase CLI ni Docker).
- Manual: no realizada (TEST-657..TEST-659).

## Bloqueantes

Razón social, NIT, domicilio, correo y teléfono de soporte, edad mínima, plazos de retención y fechas de vigencia; revisión legal de los borradores.
