# IMP-035 — Auditoría de huella digital y «Recordar acceso»

- Fecha: 2026-11-21
- Módulo: `MOD-01`
- Pruebas: `src/modules/auth/__tests__/sign-in-screen.test.tsx` (2 nuevas)

## Flujo revisado (sin errores de código encontrados)

1. Inicio de sesión: la casilla de huella activa «Recordar acceso»; al desmarcar «Recordar acceso» se desmarca la huella. Si se pide huella por primera vez, `confirmBiometricSetup` muestra el aviso del sistema antes de iniciar sesión.
2. `signIn` fija la persistencia (`RememberAwareAuthStorage.setPersistence`) antes de crear la sesión: con «Recordar acceso» la sesión se guarda cifrada (AES en AsyncStorage, clave en SecureStore); sin ella vive solo en memoria y se borra cualquier copia en disco.
3. `saveDeviceSecurityPreferences`: con «Recordar acceso» guarda la marca, el correo y, si aplica, la huella y su firma en SecureStore; sin ella borra todos los valores.
4. Arranque: la app espera `securityReady`; si la huella estaba activa, la sesión restaurada queda detrás de `BiometricUnlockScreen`, que pide la huella una sola vez y ofrece «Usar correo y contraseña». Tras desbloquear se vuelve a comprobar la cuenta.
5. Segundo plano: se vuelve a bloquear tras 30 s en segundo plano.
6. Sin biometría o sin huellas registradas: la opción no se muestra; si se quitan las huellas o cambian, se cierra la sesión local y se pide la contraseña con un aviso.
7. Cerrar sesión: desactiva la huella y cierra la sesión; el correo recordado se conserva si «Recordar acceso» seguía activo. Reinstalación: se borran los valores que quedaron en el llavero.

## Solo verificable en un dispositivo

- Aviso real de huella (Android BiometricPrompt), bloqueo por intentos, alta/baja de huellas, restauración tras cerrar la app, re-bloqueo a los 30 s y reinstalación.
