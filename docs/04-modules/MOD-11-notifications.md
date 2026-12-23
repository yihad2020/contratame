# MOD-11 — Notificaciones

**Requisitos:** `RF-097..RF-106`, `RNF-063..RNF-069`  
**Pruebas:** `TEST-350..TEST-399`  
**Implementación:** `IMP-013`  
**Estado:** Push Android implementado localmente; despliegue de credenciales y validación física pendientes

## 1. Objetivo

Dar al usuario autenticado una bandeja móvil segura y actualizada de las notificaciones transaccionales que MOD-06 a MOD-10 ya persisten. `public.notifications` permanece como única fuente de verdad.

## 2. Responsabilidades

- Leer solo las notificaciones del perfil autenticado.
- Ordenar y paginar con cursor `(created_at, id)`.
- Calcular no leídas en servidor y marcar una o todas las filas propias como leídas de forma idempotente.
- Presentar los ocho tipos existentes con contenido español e iconos del producto.
- Derivar hints de navegación para solicitud, booking y conversación.
- Sincronizar el foreground mediante Postgres Changes y reconciliación RPC.
- Mantener carga, vacío, error, refresh, paginación y fallback seguro.

## 3. Fuera de alcance

- Crear nuevos eventos o modificar la atomicidad de MOD-06 a MOD-10.
- Push Android, `device_push_tokens` físico y despacho, hasta resolver las decisiones pendientes.
- Email, SMS, pagos, favoritos, certificación o administración nueva.
- Preferencias, borrado, retención o expiración.
- Autorizar la pantalla destino mediante el payload de notificación.
- Rediseño visual general.

## 4. Modelo y eventos

La entidad congelada no cambia:

| Columna | Semántica |
|---|---|
| `id uuid` | Identidad canónica. |
| `profile_id uuid` | Destinatario, FK a `profiles`. |
| `type text` | Tipo de evento existente. |
| `title text`, `body text` | Contenido persistido en español. |
| `related_entity_type text`, `related_entity_id uuid` | Asociación polimórfica opcional. |
| `read_at timestamptz` | `NULL` no leída; timestamp leída. |
| `created_at timestamptz` | Fecha servidor. |

Eventos integrados:

| Tipo | Origen | Destino seguro |
|---|---|---|
| `service_request_created` | MOD-06 | solicitud |
| `quote_accepted` | MOD-07 | booking |
| `booking_created` | MOD-07 | booking |
| `booking_started` | MOD-08 | booking |
| `booking_completion_requested` | MOD-08 | booking |
| `booking_completed` | MOD-08 | booking |
| `review_received` | MOD-09 | fallback; no existe detalle por review |
| `message_received` | MOD-10 | conversación |

## 5. Contratos PostgreSQL

| Contrato | Resultado |
|---|---|
| `list_my_notifications(before_created_at, before_id, limit)` | Página owner-only más reciente primero, máximo 50. |
| `list_my_notifications_after(after_created_at, after_id, limit)` | Reconciliación ascendente posterior al cursor, máximo 100. |
| `get_my_notification_unread_count()` | Conteo real `read_at IS NULL` del caller. |
| `mark_my_notification_read(notification_id)` | Transición idempotente owner-only con timestamp servidor. |
| `mark_all_my_notifications_read()` | Marca todas las filas no leídas del caller con un único timestamp y devuelve cantidad afectada. |

Todos derivan el destinatario de `auth.uid()`, exigen cuenta activa/confirmada, son `SECURITY DEFINER`, fijan `search_path = ''` y exponen EXECUTE solo a `authenticated`. La tabla concede SELECT a `authenticated` únicamente para Postgres Changes; RLS `notifications_select_receiver` sigue siendo el límite. DML directo permanece revocado.

El allowlist de lectura tiene exactamente: `notification_id`, `notification_type`, `title`, `body`, `related_entity_type`, `related_entity_id`, `navigation_target_type`, `navigation_target_id`, `read_at`, `created_at`.

## 6. Flujo móvil

1. El encabezado principal consulta el contador servidor y muestra badge real.
2. El usuario abre `/notifications` dentro del grupo protegido.
3. La pantalla solicita la primera página y el contador en paralelo.
4. Pull-to-refresh reemplaza la primera página; “Cargar anteriores” usa el cursor más antiguo.
5. Realtime observa solo `INSERT`/`UPDATE` del perfil. Ante evento o reconexión, la app recupera filas por RPC y deduplica por ID.
6. Al tocar una fila no leída, primero persiste `read_at`; después navega si existe destino soportado.
7. La pantalla destino ejecuta sus propios contratos y autorización. Un destino inexistente/inaccesible conserva un fallback seguro.

## 7. Realtime

`notifications` se añade a `supabase_realtime`. El cliente filtra `profile_id=eq.<auth.uid()>`; RLS impide eventos ajenos. El payload no se renderiza directamente: actúa como señal para reconciliar la fuente canónica. La suscripción se elimina al desmontar.

## 8. Push Android

`IMP-064` incorpora `expo-notifications` y Expo Push Service sobre FCM v1. La aplicación solicita consentimiento únicamente desde la bandeja, registra tokens mediante RPC owner-only y crea los canales `service_updates` y `messages`. Un Database Webhook de `INSERT` llama a `dispatch-push-notification`; la función valida un secreto, vuelve a leer la fila y los tokens y envía un payload mínimo `{ notificationId }`.

`device_push_tokens` implementa exactamente la entidad ya diseñada: UUID, propietario, token único, plataforma, dispositivo opcional, última actividad, revocación y creación. No tiene privilegios PostgREST para clientes; `register_my_push_token`, `revoke_my_push_token` y `get_my_notification` derivan identidad de `auth.uid()` y fijan `search_path = ''`.

Al abrir el aviso, la aplicación recupera la fila propia y utiliza `notification_navigation_target`; el push no concede acceso. En primer plano no se muestra una alerta duplicada porque Realtime actualiza la bandeja canónica. La entrega es degradable: cualquier fallo externo conserva la notificación interna.

## 9. Seguridad y privacidad

- Ningún RPC acepta destinatario, título, cuerpo ni timestamp de lectura controlado por el cliente.
- La interfaz nunca recibe ubicación exacta, email ni contenido de chat.
- La notificación es información de navegación, no autorización.
- No existe key `service_role` en el móvil.
- Los eventos existentes conservan su inserción dentro de las transacciones de negocio.

## 10. Archivos principales

- `supabase/migrations/20261004020000_mod11_notifications.sql`
- `supabase/tests/database/mod11_notifications.test.sql`
- `apps/mobile/src/modules/notification/`
- `apps/mobile/src/app/(app)/notifications.tsx`
- `apps/mobile/src/app/(app)/home.tsx`
- `apps/mobile/src/modules/notification/push-notification-service.ts`
- `apps/mobile/src/modules/notification/components/PushNotificationManager.tsx`
- `supabase/migrations/20261220010000_push_notifications.sql`
- `supabase/functions/dispatch-push-notification/`

## 11. Trazabilidad

`RF-097..RF-106` / `RNF-063..RNF-069` → este módulo → `IMP-013` → `TEST-350..TEST-399`.

## 12. Estado de validación

La ampliación push reconstruye localmente las migraciones completas y aprueba 29 aserciones pgTAP específicas, TypeScript, ESLint y las 66 suites con 429 pruebas Jest. La migración, la Edge Function, la credencial FCM v1 y el Database Webhook están desplegados. La instalación y prueba en Android físico permanecen pendientes y no se registran como PASS.

## Ampliación IMP-026 — Aviso accionable en Inicio

- `src/modules/notification/notification-attention.ts`: prioridad, audiencia (`customer` / `worker` / `any`) y copia fija por tipo; `selectHomeAttention` y `attentionCountLabel`.
- `src/modules/notification/use-home-attention.ts`: lee `list_my_notifications(null, 50)` y `get_my_notification_unread_count`, se suscribe con `subscribeToOwnNotifications` y relee al recibir cambios; `open()` marca leído y navega con `notificationRoute`, o abre `/(app)/notifications?unavailable=1`.
- `src/modules/notification/components/HomeAttentionBanner.tsx`: superficie compacta azul suave, ícono, título, descripción, acción y conteo. Sin mascota.
- Destinos nuevos: `worker_profile` → `/(app)/worker-onboarding/status` (la pantalla relee el perfil propio; el id no se usa). `support_ticket` se habilita con MOD-14.
- Migración `20261121010000_actionable_notifications.sql`: `quote_sent`, decisiones de aprobación, `private.notification_navigation_target` y corrección del texto de MOD-08.
