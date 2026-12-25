# MOD-17 — Excepciones de la contratación

MOD-17 amplía el booking de MOD-08 con cuatro flujos explícitos: cancelación programada, reprogramación por acuerdo, inasistencia moderada y disputa moderada.

## Contratos

- `cancel_booking(uuid, text)`
- `propose_booking_reschedule(uuid, timestamptz)`
- `respond_booking_reschedule(uuid, text)`
- `withdraw_booking_reschedule(uuid)`
- `get_my_booking_operations(uuid)`
- `report_booking_no_show(uuid)`
- `create_booking_dispute(uuid, text, text)`
- `list_admin_booking_cases(text, text, timestamptz, uuid, integer)`
- `get_admin_booking_case(uuid)`
- `transition_booking_case(uuid, text, text)`

## Modelo

`booking_reschedule_proposals` conserva la negociación de horario sin sobrescribir la fecha original. `booking_schedule_history` registra cada aceptación. `booking_cases` representa expedientes de tipo `no_show` o `dispute`; sus estados son `open`, `under_review`, `resolved` y `dismissed`.

## Seguridad

Las tablas no aceptan escritura directa desde clientes. Todas las mutaciones pasan por RPC transaccionales, identidad derivada, comprobación de participación y locks. Los casos administrativos requieren `private.is_current_user_admin()`.

## Consecuencias

La cancelación y la inasistencia confirmada terminalizan un booking como `cancelled`. Confirmar la inasistencia de un booking ya cancelado conserva su cancelación original. Una reprogramación solo modifica `scheduled_at` cuando la contraparte acepta. Resolver una disputa no modifica automáticamente booking, pagos, reseñas ni estado de cuenta.

