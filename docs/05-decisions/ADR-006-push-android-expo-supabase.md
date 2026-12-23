# ADR-006 — Push Android mediante Expo y Supabase

**Estado:** Aceptada  
**Fecha:** 2026-12-20  
**Módulo:** `MOD-11`

## Contexto

La bandeja interna ya persiste eventos transaccionales y los sincroniza en primer plano. Se requiere avisar al usuario con la aplicación en segundo plano o cerrada sin introducir otro backend, exponer secretos en el APK ni convertir el proveedor externo en fuente de verdad.

## Decisión

Se adopta Expo Push Service, transportado por FCM v1 en Android. Una Supabase Edge Function recibe exclusivamente webhooks autenticados de `notifications INSERT`, vuelve a consultar la fila canónica y los tokens activos con `service_role`, y envía un payload que contiene solo `notificationId`.

Los tokens viven en `device_push_tokens`, entidad ya prevista en el modelo. El cliente accede únicamente mediante RPC owner-only. La solicitud del permiso es contextual desde la bandeja y el cierre de sesión revoca el token guardado por esa instalación.

## Consecuencias

- No se añade servidor, base de datos ni proveedor comercial adicional.
- Expo Push Service, FCM y las cuotas iniciales de Edge Functions permiten operar sin costo dentro del alcance académico.
- Push requiere un APK nativo y credenciales FCM v1; Expo Go no es evidencia válida.
- Una falla de entrega nunca elimina ni revierte la fila de `notifications`.
- La aplicación debe validar nuevamente identidad, propiedad y destino al abrir el aviso.

## Alternativas descartadas

- FCM directo: aumenta manejo de credenciales, API y reintentos sin beneficio necesario para Android inicial.
- OneSignal: añade SDK, tratamiento de datos y dependencia externa innecesarios.
- Envío desde el móvil: expondría capacidad de despacho y permitiría suplantar destinatarios/contenido.
