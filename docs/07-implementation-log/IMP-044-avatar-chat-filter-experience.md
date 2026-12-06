# IMP-044 — Identidad en chat y experiencia de filtros

- Fecha: 2026-11-24
- Módulos: `MOD-01`, `MOD-04`, `MOD-06`, `MOD-10`
- Requisitos: `RF-039`, `RF-093`, `RF-158`
- Base de datos: sin cambios

## Implementación

- Cada mensaje de usuario muestra la foto o las iniciales de su remitente: contraparte a la izquierda y usuario autenticado a la derecha. Los mensajes del sistema no reciben avatar.
- Chat presenta el título del servicio como texto simple, sin convertir el trabajo en una etiqueta decorativa.
- Solicitudes conserva la foto de la persona participante, pero elimina la fotografía genérica del trabajo; el servicio se identifica por su título real.
- La pantalla de emparejamiento se abre únicamente al confirmar el modal de filtros. Entrada inicial, categorías, búsqueda textual, actualización y paginación mantienen carga normal.
- Se retiró la etiqueta verde decorativa de la pantalla de emparejamiento.

## Validación

- TypeScript: aprobado.
- ESLint de archivos modificados: aprobado.
- Jest dirigido: burbujas con identidad, filtros, mapa y emparejamiento.
- APK Android ARM64: compilado correctamente mediante `assembleRelease`.
- Firma APK v2, paquete `com.contratamebo.app`, SDK mínimo 24, SDK objetivo 36, arquitectura `arm64-v8a` y metadato nativo de Google Maps: verificados.
- Revisión visual final en un dispositivo Android real: pendiente.
