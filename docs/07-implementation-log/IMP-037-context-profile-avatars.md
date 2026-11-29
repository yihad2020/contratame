# IMP-037 — Fotos de perfil en identidades contextuales

- Fecha: 2026-11-22
- Módulos: `MOD-01`, `MOD-04`, `MOD-06`, `MOD-08`, `MOD-09`, `MOD-10`, `MOD-12`
- Requisitos: `RF-158`, `RNF-093`
- Base de datos: `20261122010000_context_profile_avatars.sql`

## Cambios

- Nueva RPC `get_context_avatar_paths`: consulta por lotes de hasta 50 solicitudes, trabajos, conversaciones o reportes, siempre limitada a contextos que pertenecen al usuario o en los que participa.
- La política de lectura del bucket privado permite firmar el avatar vigente de la contraparte de una solicitud existente. No expone ids de perfil, correo, teléfono ni fotografías públicas de clientes.
- La app muestra `UserAvatar` junto al nombre en Chat, detalle de conversación, Solicitudes, detalle de solicitud, Mis trabajos, detalle y reseña de trabajo, Favoritos, selección del trabajador y Mis reportes.
- Explorar, perfil público, Inicio, Mi perfil y reseñas con nombre ya mostraban la foto y se conservaron.
- Sin foto, sin permiso o con error de carga se mantienen las iniciales.

## Validación

- TypeScript: aprobado (`npx tsc --noEmit`).
- ESLint: aprobado sin errores; permanece una advertencia preexistente en `device-security.test.ts`.
- Jest: 48 suites y 333 pruebas aprobadas.
- pgTAP: `context_profile_avatars.test.sql` aprobado con 13 aserciones. Comprueba contrato y privilegios de la RPC, acceso recíproco entre cliente y trabajador, denegación a terceros y `anon`, lectura privada del objeto autorizado, tipo de contexto válido y límite máximo de 50 identificadores.
- Suite completa de base de datos local: 22 archivos y 1042 pruebas aprobadas después de reproducir las 24 migraciones desde cero.
- Supabase remoto: migración aplicada el 2026-11-29; historial 24/24 alineado y contrato/permisos confirmados mediante inspección de solo lectura. Véase `IMP-049`.
- `git diff --check`: sin errores; únicamente avisos de conversión LF/CRLF en dos archivos Markdown.
- Prueba manual con dos cuentas en Android real: pendiente para la fase final de validación móvil.
