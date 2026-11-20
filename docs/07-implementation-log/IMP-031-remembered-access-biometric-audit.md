# IMP-031 — Auditoría y corrección del acceso recordado y la biometría

- Fecha: 2026-11-21
- Fase: 6 de 7
- Módulo: `MOD-01`
- Requisitos: RF-171..RF-176, RNF-097..RNF-098
- Pruebas: TEST-660..TEST-689

## Hallazgos de la auditoría

1. `persistSession` siempre persistía la sesión: desmarcar «Recordar acceso» solo olvidaba el correo.
2. No había re-bloqueo al volver del segundo plano.
3. «Usar correo y contraseña» desactivaba la biometría de forma permanente.
4. Un valor cifrado corrupto o sin clave podía romper el arranque.
5. Restos del llavero tras reinstalar (iOS) mantenían preferencias antiguas.
6. Una sesión expirada terminaba en estado de error genérico.
7. Sin manejo diferenciado de cancelación, bloqueo del sensor, biometría no disponible o cambio de biometría.

## Cambios

- `src/lib/auth-storage.native.ts`: `RememberAwareAuthStorage` (memoria vs. persistencia cifrada según `contratame.auth.remember-access`), descifrado tolerante a corrupción; `setPersistence` en el contrato (`auth-storage.types.ts`, web sin efecto); `src/lib/remember-access-flag.ts`.
- `src/modules/auth/access-lock.ts`: reglas puras (gracia de 30 s, 3 intentos, clasificación, mensajes, sesión expirada, avisos).
- `device-security.native.ts`: firma biométrica, detección de reinstalación, `forgetDeviceAccess`, `authenticateWithBiometricsDetailed`.
- `auth-context.tsx`: persistencia elegida antes de iniciar sesión, re-bloqueo por `AppState`, re-consulta de cuenta tras desbloquear, sesión expirada → Iniciar sesión con aviso, `forgetThisDevice`, `sessionNotice`, `biometricEnabled`.
- `BiometricUnlockScreen.tsx`: solicitud automática única, sin bucles, contraseña como respaldo.
- `sign-in.tsx`: aviso de sesión, texto según «Recordar acceso», preferencia biométrica preseleccionada.
- `profile.tsx`: «Dejar de recordar este dispositivo».

## Decisiones conservadoras

- Tras actualizar, quien no tenía «Recordar acceso» activo deberá iniciar sesión una vez (se purga la sesión persistida por versiones anteriores).
- Un cambio de biometría o restos de una reinstalación cierran la sesión local en lugar de confiar en la biometría.
- Limitación conocida: `expo-local-authentication` no expone el estado de dominio; una huella nueva del mismo tipo no se detecta.

## Validación

- Móvil: typecheck, lint (0 errores, 1 advertencia previa) y Jest pasan.
- Manual en dispositivo: NO REALIZADA.
