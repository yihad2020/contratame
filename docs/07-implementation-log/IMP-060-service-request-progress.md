# IMP-060 — Seguimiento comprensible de solicitudes

**Fecha:** 2026-12-17  
**Módulo:** `MOD-06`  
**Requisitos relacionados:** `RF-054`, `RF-055`, `RF-057`  
**Base de datos:** sin cambios

## Objetivo

Explicar en el detalle de una solicitud qué parte del recorrido ya ocurrió y qué debe suceder después, sin modificar el ciclo transaccional ni presentar acciones que el usuario no puede ejecutar.

## Implementación

- Se agregó una representación vertical y accesible de tres etapas: solicitud, cotización y contratación.
- Los mensajes distinguen la perspectiva del cliente y del trabajador.
- Los estados `rejected`, `cancelled` y `expired` se presentan como terminales y no sugieren continuaciones inexistentes.
- La lógica de presentación se mantiene en el modelo de MOD-06 y el componente visual consume únicamente ese resultado tipado.
- No se agregaron dependencias, RPC, migraciones, estados ni reglas de negocio.

## Validación

| Control | Resultado |
| --- | --- |
| TypeScript móvil | Aprobado |
| ESLint móvil | Aprobado, 0 errores |
| Jest focalizado MOD-06 | Aprobado, 19 pruebas |
| Base de datos | No aplica; cambio exclusivamente de presentación |
| Android / APK | No ejecutado por indicación del usuario |

Las pruebas nuevas cubren las tres etapas activas, mensajes por perspectiva y estados terminales sin acciones implícitas.
