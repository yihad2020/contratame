# IMP-061 — Acceso al chat desde la contratación

**Fecha:** 2026-12-17  
**Módulos:** `MOD-08`, `MOD-10`  
**Requisito relacionado:** `RF-094`  
**Base de datos:** sin cambios

## Implementación

- El detalle de una contratación muestra una acción directa para abrir su conversación.
- La ruta utiliza el `service_request_id` ya incluido en el contrato autorizado del booking.
- Se reutiliza `get_my_conversation_for_request`; no se crea otra conversación ni se amplían participantes o permisos.
- Una conversación cerrada conserva el comportamiento existente de historial de solo lectura.

## Validación

| Control | Resultado |
| --- | --- |
| TypeScript móvil | Aprobado |
| ESLint móvil | Aprobado, 0 errores |
| Jest focalizado MOD-08 / MOD-10 | Aprobado, 2 suites y 28 pruebas |
| Base de datos | No aplica; reutiliza el contrato existente |
| Android / APK | No ejecutado por indicación del usuario |
