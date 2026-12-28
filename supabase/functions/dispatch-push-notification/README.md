# dispatch-push-notification

Canal externo de entrega para las filas canónicas de `public.notifications`.

## Configuración remota

1. Desplegar la función con `verify_jwt = false`; la función valida la credencial
   interna enviada por el Database Webhook y vuelve a leer la notificación y sus
   tokens con `service_role`.
2. Crear un Database Webhook sobre `public.notifications`, evento `INSERT`, tipo
   Supabase Edge Function y destino `dispatch-push-notification`.
3. En HTTP Headers, elegir `Add secret key`. La función admite la clave secreta
   administrada que Supabase entrega mediante `apikey`. También se admite
   un secreto dedicado de al menos 32 caracteres mediante
   `x-push-webhook-secret` y `PUSH_WEBHOOK_SECRET` cuando se requiera rotación
   independiente.

El cliente nunca recibe `service_role` ni el secreto del webhook. El payload de
Expo contiene solo `notificationId`; al tocarlo, la aplicación vuelve a leer la
fila canónica con autorización owner-only.

## Channels & Full-Color Logo

- `messages`: high-priority channel for `message_received`.
- `news`: default-priority channel for `platform_announcement` (admin-published news, updates, and maintenance notices).
- `service_updates`: default-priority channel for all booking, request, quote, review, report, verification, support, and account status notifications.
- `PUSH_NOTIFICATION_LOGO_URL` (optional HTTPS secret): when configured (e.g., pointing to the hosted original `contratame-bear.png` / `contratame-app-icon.png`), attached as Expo Push `richContent.image` so Android displays the full-color original logo alongside the required monochrome status-bar silhouette.
