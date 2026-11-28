# IMP-023 — Ícono de aplicación y acceso biométrico

**Fecha:** 2026-11-18
**Módulo:** `MOD-01`
**Requisitos:** `RF-004`, `RF-005`, `RF-006`, `RF-011`, `RNF-003`, `RNF-005`, `RNF-008`

## Objetivo

Preparar la APK Android de presentación con la mascota oficial como ícono y una opción segura para recordar el acceso y desbloquear una sesión persistida mediante huella o biometría del dispositivo.

## Implementación

- Se generaron variantes cuadradas de la mascota existente para el ícono general y el primer plano del ícono adaptativo Android.
- Se incorporó `expo-local-authentication` con su configuración nativa.
- El login permite recordar el acceso y, cuando el equipo lo admite, activar el ingreso biométrico.
- Se recuerda únicamente el correo y la sesión ya cifrada por el almacenamiento de autenticación existente; no se almacena la contraseña.
- La próxima apertura bloquea una sesión restaurada antes de montar las rutas protegidas hasta completar el desafío biométrico.
- La alternativa “Usar correo y contraseña” elimina el atajo biométrico, cierra la sesión local y vuelve al login.
- El cierre de sesión explícito también desactiva el atajo biométrico.
- Web y equipos sin biometría conservan el flujo convencional.

## Fronteras preservadas

- Sin migraciones, RPC nuevas ni cambios en RLS.
- Supabase Auth continúa como única fuente de identidad y credenciales.
- La biometría es una protección local de conveniencia, no MFA del servidor.
- No se modificaron roles, aprobación profesional ni reglas de navegación por estado de cuenta.

## Validación

- TypeScript: aprobado.
- ESLint: aprobado sin caché.
- Jest: 22 suites y 196 pruebas aprobadas.
- Configuración pública Expo: íconos general/adaptativo y permisos `USE_BIOMETRIC`/`USE_FINGERPRINT` confirmados.
- Prebuild Android: aprobado.
- APK release arm64: ensamblada para `com.contratamebo.app`, versión `1.0.0`, `minSdk 24` y `targetSdk 36`.
- Firma: APK Signature Scheme v2 verificada correctamente. Para esta presentación se utilizó el certificado Android Debug; una distribución en tienda requerirá una clave de producción protegida.
- Artefacto: `apps/mobile/dist/contratame-1.0.0-arm64-release.apk` (60,13 MiB).
- SHA-256: `C7CD64B344C5FD1446FE68E72FB613B7C4966A8C75681F6867CB69B3BED99ED6`.
