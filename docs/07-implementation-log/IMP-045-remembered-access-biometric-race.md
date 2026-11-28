# IMP-045 — Persistencia de acceso recordado y biometría

Fecha: 2026-11-24
Módulo: `MOD-01`
Requisitos: `RF-171`, `RF-174`, `RF-185`, `RNF-098`, `RNF-101`

## Problema

Supabase puede emitir `SIGNED_IN` antes de que `signInWithPassword` resuelva. La hidratación asociada incrementaba el identificador interno de operación y hacía que el flujo original terminara antes de guardar las preferencias de «Recordar acceso», correo y biometría. La sesión parecía funcionar en ese momento, pero al reabrir la aplicación no existía la configuración necesaria para restaurarla y solicitar la huella.

## Implementación

- El inicio de sesión guarda las preferencias seguras después de la autenticación, sin considerar obsoleta esa confirmación por el evento `SIGNED_IN` de la misma operación.
- El estado React solo se actualiza si la operación todavía es vigente; así se mantiene la protección ante operaciones realmente reemplazadas.
- Si SecureStore no puede confirmar las preferencias, se desactiva la persistencia, se cierra la sesión local y se devuelve un error comprensible. No queda una sesión parcialmente recordada.
- La contraseña no se guarda. Se conserva únicamente el correo, las banderas de seguridad y la sesión cifrada de Supabase.
- Se agregó una prueba de regresión que reproduce `SIGNED_IN` antes de la resolución del acceso y verifica el guardado de las preferencias elegidas.

## Validación

- TypeScript: aprobado.
- ESLint completo de `apps/mobile/src`: 0 errores; permanece 1 advertencia anterior en una prueba no modificada.
- Pruebas de autenticación y seguridad local: 5 suites, 43 pruebas aprobadas.
- Pruebas móviles completas: 55 suites, 346 pruebas aprobadas.
- `assembleRelease` local con JDK 17, CMake 3.31.6 y arquitectura `arm64-v8a`: aprobado.
- Firma APK v2, paquete `com.contratamebo.app`, SDK mínimo 24, objetivo 36 y permisos `USE_BIOMETRIC`/`USE_FINGERPRINT`: verificados.
- APK: `outputs/Contratame-2026-11-24-final-biometric-remember-arm64-release.apk`.
- SHA-256: `40A3916A13AC8AEBE373B2F895F7CC9BC7F9731CC0D4A5F91017EF942BB8111F`.

## Limitación de validación

El comportamiento del diálogo biométrico del sistema requiere una comprobación final en un dispositivo Android con huella registrada. Las pruebas automatizadas validan la decisión, persistencia, bloqueo y recuperación, pero no pueden operar el sensor físico.
