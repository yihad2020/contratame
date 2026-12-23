# Plan de pruebas — MOD-17 Excepciones de la contratación

**Trazabilidad:** `RF-207..RF-218`, `RNF-127..RNF-131`, `IMP-067`.

| ID | Escenario | Resultado esperado |
|---|---|---|
| TEST-765 | Cliente o trabajador cancela un booking programado con motivo válido. | Estado `cancelled`, motivo, actor, timestamp, historial, auditoría y notificación atómicos. |
| TEST-766 | Tercero, estado distinto o motivo inválido intenta cancelar. | Rechazo sin cambios parciales. |
| TEST-767 | Participante propone fecha futura. | Una propuesta pendiente; fecha original intacta; contraparte notificada. |
| TEST-768 | Proponente intenta responder o existe otra propuesta pendiente. | Rechazo por autorización o unicidad. |
| TEST-769 | Contraparte acepta. | Fecha actualizada, historial de horario, propuesta terminal y notificación. |
| TEST-770 | Contraparte rechaza o proponente retira. | Propuesta terminal; fecha original intacta. |
| TEST-771 | Inasistencia antes de 30 minutos o en estado distinto. | Rechazo sin expediente. |
| TEST-772 | Participante reporta inasistencia válida dos veces. | Primer caso abierto; segundo intento rechazado. |
| TEST-773 | Administrador confirma inasistencia. | Booking programado cancelado y ambos participantes notificados. |
| TEST-774 | Administrador desestima inasistencia. | Booking no cambia. |
| TEST-775 | Disputa válida en estados permitidos. | Caso abierto con categoría y descripción normalizadas. |
| TEST-776 | Disputa duplicada abierta o contenido inválido. | Rechazo sin caso adicional. |
| TEST-777 | Administrador revisa y resuelve/desestima disputa. | Caso terminal, notas y auditoría; sin mutar pagos, reseñas, cuentas o booking. |
| TEST-778 | Participante/tercero/admin consulta información. | Participante recibe solo su resumen; tercero cero filas; admin expediente completo. |
| TEST-779 | Doble toque y carreras. | Locks e índices permiten una sola transición válida. |
| TEST-780 | UI móvil. | Solo se muestran acciones habilitadas; formularios validan longitud y estados de carga/error. |
| TEST-781 | Panel administrativo. | Filtros, detalle y decisiones respetan estados y notas requeridas. |

## Ejecución

- pgTAP: autorización, constraints, atomicidad, locks lógicos, notificaciones y auditoría.
- Jest/Vitest: normalización, reglas de presentación y navegación.
- Android real: selectores de fecha/hora, modales, doble toque y actualización por notificación.

