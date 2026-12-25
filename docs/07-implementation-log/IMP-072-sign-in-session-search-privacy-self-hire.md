# IMP-072 — Inicio de sesión, sesión estable, distancia privada y autocontratación

## Trazabilidad

- Módulos: `MOD-01`, `MOD-04`, `MOD-05`, `MOD-06`, `MOD-08`, `MOD-09` y `MOD-12`.
- Origen: hallazgos 1 a 4 de la revisión de la app, aprobados por el responsable el 25 de diciembre de 2026.
- Migración: `20261225020000_search_privacy_and_self_hire.sql`. Agrega o reemplaza funciones y disparadores; no edita migraciones anteriores ni modifica filas.
- Estado: aplicada en Supabase local y en `contratame-dev` (25 de diciembre de 2026). La APK y la prueba en un teléfono Android siguen pendientes.

## Qué cambia

1. **Error al iniciar sesión.** La pantalla sigue abierta mientras se comprueban los datos: el correo se conserva y el error aparece en español. Antes, la carga global la reemplazaba y el mensaje se perdía.
2. **Sesión estable.** Renovar el token, cambiar la foto o la contraseña actualiza la cuenta sin recargar la app ni descartar formularios. Cerrar sesión, una suspensión, una sesión vencida o un cambio de cuenta se siguen aplicando.
3. **Distancia privada.** Explorar mide distancia, cobertura y radio desde `public_location`, el mismo punto aproximado del mapa. Antes usaba la ubicación privada, y varias consultas permitían deducirla.
4. **Autocontratación.** La base de datos rechaza solicitudes, trabajos y reseñas de un trabajador hacia sí mismo. En su propio perfil público ve un aviso y no aparecen «Solicitar servicio», WhatsApp, favorito ni reporte; el corazón tampoco aparece en su tarjeta de Explorar.

## Decisiones

- El bloqueo está en disparadores de `service_requests`, `bookings` y `reviews`, para cubrir cualquier vía de escritura. Errores: `42501` con `self service request is not allowed` o `self review is not allowed`.
- Un trabajador puede seguir contratando a otros trabajadores.
- Los registros propios anteriores no se borran. No pueden avanzar a contratación ni recibir reseña, y dejan de ofrecerse para recontratar o reseñar.
- Las distancias son aproximadas: el punto público puede estar a cerca de 1,5 km del real. Un trabajador próximo al límite puede entrar o salir del radio elegido.
- Si falla la conexión al renovar la sesión, se conserva la pantalla actual; el servidor sigue validando cada operación.

## Verificación

- pgTAP local tras `supabase db reset`: 32 archivos y 1440 pruebas correctas; 34 son de `search_privacy_self_hire.test.sql`.
- `supabase db lint`: sin errores en `public` y `private`.
- Jest: 84 suites y 641 pruebas correctas. TypeScript, ESLint, `git diff --check` y exportación Android de prueba: correctos.
- No probado: servidor remoto, APK ni teléfono Android.
