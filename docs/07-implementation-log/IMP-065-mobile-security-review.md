# IMP-065 — Revisión de seguridad móvil

**Fecha:** 2026-12-22  
**Módulo:** `MOD-01`  
**Requisitos:** `RF-005`, `RF-006`, `RF-010`, `RF-011`, `RF-171..RF-176`, `RF-193..RF-195`, `RNF-003`, `RNF-008`, `RNF-113`, `RNF-125`, `RNF-126`

## Alcance revisado

- Restauración cifrada de sesión, acceso recordado, bloqueo biométrico, segundo plano y logout.
- Recuperación de contraseña, enlace profundo y sesión temporal.
- SecureStore, ausencia de contraseña persistida y limpieza ante reinstalación/corrupción.
- Capturas, grabación y vista de Android Recientes en pantallas sensibles.
- Permisos contextuales y aplicación de `account_status`.

## Resultado

- Se conservó `LargeSecureStore` y la selección memoria/persistencia ya probada; no se introdujeron secretos ni almacenamiento de contraseña.
- Se restringieron los callbacks de Auth a las dos rutas nativas registradas.
- Se agregó revalidación de estado al volver al primer plano, independiente de la biometría.
- El logout quedó explícitamente limitado al dispositivo actual.
- Se agregó `expo-screen-capture ~57.0.4` y protección selectiva de contraseñas y ubicaciones/direcciones privadas.
- No hubo cambios de base de datos, RLS, RPC ni reglas de negocio.

## Validación

- TypeScript: PASS.
- ESLint sin caché: PASS.
- Jest focalizado: 4 suites, 35 pruebas PASS.
- Regresión móvil completa: 67 suites, 445 pruebas PASS.
- Prueba física de captura/Recientes: pendiente hasta generar e instalar una nueva APK nativa.
