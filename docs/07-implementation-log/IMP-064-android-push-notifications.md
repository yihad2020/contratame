# IMP-064 — Notificaciones push Android

**Fecha:** 2026-12-20  
**Módulo:** `MOD-11`  
**Requisitos:** `RF-202..RF-206`, `RNF-119..RNF-124`  
**Decisión:** `ADR-006`

## Resultado implementado

- Dependencia nativa `expo-notifications` compatible con Expo SDK 57.
- Icono monocromático transparente derivado del oso oficial y color azul de marca.
- Canales Android separados para mensajes y actualizaciones de servicios.
- Consentimiento contextual en la bandeja, sin interrupción al primer arranque.
- Registro, reasignación y revocación owner-only de `device_push_tokens`.
- Apertura por UUID canónico y navegación derivada en PostgreSQL.
- Edge Function autenticada con clave secreta administrada de Supabase, allowlist de eventos, lotes de 100, reintentos acotados e invalidación de tokens reportados como no registrados.
- Revocación best-effort antes de cerrar sesión.
- Firebase `contratame-d50fc`, FCM v1 y credencial Expo/EAS asociados a `com.contratamebo.app`.
- Database Webhook remoto `dispatch_push_notifications` sobre `notifications INSERT`.
- Versión Android `1.2.0` (`versionCode 3`) para actualización sobre la compilación anterior.

## Validación ejecutada

- Reset local completo: PASS.
- `push_notifications.test.sql`: 29/29 aserciones PASS.
- TypeScript: PASS.
- ESLint: PASS.
- Pruebas Jest completas: 66 suites y 429 pruebas PASS.
- Configuración Expo y coincidencia Firebase/paquete Android: PASS.
- Migraciones y Edge Function desplegadas en `contratame-dev`: PASS.
- Webhook remoto creado y visible en Supabase: PASS.
- APK release ARM64 compilada y firmada: PASS.
- Metadatos verificados: paquete `com.contratamebo.app`, versión `1.2.0`, `versionCode 3` y permiso `POST_NOTIFICATIONS`.
- Firma APK Signature Scheme v2 verificada: PASS.
- Artefacto: `apps/mobile/outputs/Contratame-1.2.0-build3-push-release.apk` (SHA-256 `3F6DAE0458ADAA412A7988D9327353B0321E16A2D7C985022B019B3E2E65D204`).

## Pendiente externo

- Instalar la APK nativa en Android y conceder el permiso desde la bandeja.
- Ejecutar la prueba física en foreground, background y estado terminado.
