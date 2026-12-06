# IMP-020 — Hotfix Android físico

**Fecha:** 2026-11-16
**Rama:** `polish/final-mobile-ui`
**Estado:** PARCIAL — CONSULTA PROPIA CORREGIDA / CRASH NATIVO BLOQUEADO POR EVIDENCIA Y CONFIGURACIÓN EXTERNAS

## Trazabilidad

- `MOD-02`: `RF-011`, `RF-022`, `RNF-008`, `RNF-013`, `RNF-014`.
- `MOD-06`: `RF-052`, `RF-056`, `RNF-037`, `RNF-038`.

## Consulta del perfil profesional propio

`getOwnWorkerProfile()` aplicaba `maybeSingle()` a todas las filas visibles por RLS. La política vigente permite que una cuenta administradora vea varios `worker_profiles`, por lo que esa consulta no garantizaba cardinalidad de perfil propio.

La operación ahora obtiene el usuario autenticado mediante Supabase Auth, exige un UID vigente y filtra `worker_profiles.profile_id` por ese UID antes de `maybeSingle()`. La ausencia legítima de perfil continúa devolviendo `null`; errores Auth o PostgREST continúan llegando a la capa existente de mensajes seguros.

Se agregó cobertura Jest para:

- usuario autenticado sin perfil devuelve `null`;
- solo se consulta el perfil del UID autenticado;
- una sesión sin usuario no consulta `worker_profiles`;
- los errores backend se preservan para su transformación segura.

## Crash al abrir Solicitar servicio

No se aplicó un parche especulativo. ADB está instalado, pero no había ningún dispositivo conectado para capturar la excepción requerida.

La auditoría estática determinó que `RequestServiceScreen` importa `expo-location`, el `DateTimeField` estable y `RequestLocationPicker`; la variante Android de este último importa y renderiza `react-native-maps`. El APK preview contiene Google Play Services Maps, pero su manifiesto no incluye `com.google.android.geo.API_KEY`. El entorno EAS `preview` tampoco define una variable para la clave Android de Google Maps y `app.json` no configura el plugin de `react-native-maps`.

Antes de implementar y reconstruir se requiere:

1. conectar el dispositivo y capturar el stack completo con ADB;
2. disponer de una clave de Maps SDK for Android restringida al package `com.contratamebo.app` y al SHA-1 del certificado EAS;
3. configurar el plugin de `react-native-maps`, reconstruir e inspeccionar el manifiesto resultante;
4. repetir las pruebas físicas prioritarias A–E.

## Validación ejecutada

| Control | Resultado |
|---|---|
| `npm ci --include=dev` | PASS |
| TypeScript | PASS |
| ESLint | PASS |
| Jest | PASS; 19 suites / 184 pruebas |
| `expo install --check` | PASS; dependencias al día |
| Expo Doctor | PASS; 21/21 |
| Export web | PASS |
| Migraciones Supabase vinculadas | PASS; local y remoto alineados hasta `20261026010000` |
| APK nuevo | NO EJECUTADO; el bloqueo nativo no está corregido |
