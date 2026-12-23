# ADR-007 — Excepciones de contratación sin sanciones automáticas

**Estado:** Aceptado  
**Módulo:** `MOD-17`

## Contexto

El ciclo principal no cubría cancelación, cambios de fecha, inasistencia ni desacuerdos. Mezclarlos con reportes genéricos impedía representar su estado y sus efectos de forma verificable.

## Decisión

Modelar propuestas de reprogramación, historial de horario y expedientes de booking como entidades separadas. La base de datos autoriza y ejecuta cada transición. Solo una cancelación explícita o una inasistencia confirmada puede terminalizar el booking. Una disputa administrativa nunca modifica automáticamente pagos, reseñas o cuentas.

## Consecuencias

- Los participantes conservan evidencia del acuerdo y sus cambios.
- La administración dispone de una cola específica.
- No se inventan penalidades, compensaciones ni reglas de pago.
- Las nuevas entidades se incluyen en el journal transaccional de respaldo.

