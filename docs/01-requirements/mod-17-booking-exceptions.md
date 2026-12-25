# Requisitos — MOD-17 Excepciones de la contratación

**Módulo:** `MOD-17`  
**Requisitos:** `RF-207..RF-218`, `RNF-127..RNF-131`  
**Implementación:** `IMP-067`

## Objetivo

Completar el ciclo operativo de una contratación con cancelación, reprogramación acordada, reporte de inasistencia y disputas moderadas, sin procesar pagos ni aplicar sanciones automáticas.

## Requisitos funcionales

- **RF-207 — Cancelar una contratación programada.** El cliente o el trabajador asignado puede cancelar únicamente un booking `scheduled`, indicando un motivo normalizado de 10 a 500 caracteres.
- **RF-208 — Terminalizar la cancelación.** La cancelación cambia el booking a `cancelled`, registra actor, hora, motivo, historial, auditoría y notifica a la contraparte en una sola transacción.
- **RF-209 — Proponer una reprogramación.** Cualquiera de los participantes puede proponer una fecha futura mientras el booking esté `scheduled`; solo puede existir una propuesta pendiente por booking.
- **RF-210 — Responder una reprogramación.** Solo la contraparte puede aceptar o rechazar. La fecha original no cambia hasta la aceptación.
- **RF-211 — Retirar una propuesta.** Quien propuso puede retirar su propuesta pendiente. Las propuestas no vencen automáticamente.
- **RF-212 — Registrar historial de horario.** La aceptación conserva horario anterior, nuevo horario, proponente, respondiente y timestamps, además de auditoría y notificaciones.
- **RF-213 — Reportar inasistencia.** Un participante puede reportar a la contraparte desde 30 minutos después de `scheduled_at`, solo si el booking continúa `scheduled`, una vez por participante y booking.
- **RF-214 — Moderar inasistencia.** El administrador puede poner el caso en revisión, confirmarlo o desestimarlo. Confirmar cancela el booking con un motivo estructurado si sigue programado; si ya estaba cancelado, solo registra la decisión y conserva la cancelación original. Un booking iniciado o completado no admite la confirmación. Desestimar no modifica el booking.
- **RF-215 — Abrir disputa.** Un participante puede abrir una disputa en `in_progress`, `completion_pending`, `completed` o `cancelled`, con categoría permitida y descripción de 20 a 2000 caracteres.
- **RF-216 — Evitar casos paralelos duplicados.** Solo puede existir una disputa abierta o en revisión por participante y booking.
- **RF-217 — Moderar disputa.** El administrador puede pasarla a revisión, resolverla o desestimarla con notas de resolución. La decisión no altera pagos, reseñas ni cuentas.
- **RF-218 — Consultar casos propios.** Cada participante ve únicamente sus propuestas y casos vinculados al booking; el administrador consulta el expediente completo mediante contratos exclusivos.

## Requisitos no funcionales

- **RNF-127 — Autorización:** identidad derivada de `auth.uid()`, cuenta activa, participación comprobada, RLS forzada y RPC con privilegio mínimo.
- **RNF-128 — Integridad:** locks de fila, índices parciales y transacciones atómicas impiden doble cancelación, propuestas pendientes duplicadas y decisiones stale.
- **RNF-129 — Privacidad:** la UI móvil no expone UUID internos, notas administrativas ni datos de terceros; el panel se limita a administradores.
- **RNF-130 — Trazabilidad:** toda mutación relevante escribe auditoría y, cuando cambia el estado del booking, historial inmutable.
- **RNF-131 — Compatibilidad:** se extiende MOD-08 sin cambiar el contrato aceptado, precio, participantes ni mecanismo externo de pago.

## Categorías de disputa

`service_quality`, `agreement`, `communication`, `safety` y `other`.

## Exclusiones

Penalidades, reembolsos, comisiones, vencimiento automático, compensaciones, bloqueo automático de cuentas, alteración automática de reseñas y resolución de pagos.

