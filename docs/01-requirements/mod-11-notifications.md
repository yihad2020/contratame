# MOD-11 — Requisitos de notificaciones

**Módulo:** `MOD-11 — Notificaciones`  
**Implementación:** `IMP-013`  
**Pruebas:** `TEST-350..TEST-399`  
**Estado:** Push Android implementado y desplegado; compilación y validación física pendientes

## Alcance y fuente de verdad

La tabla congelada `public.notifications` es la fuente canónica. MOD-11 presenta y actualiza esas filas; no fabrica notificaciones en el cliente ni altera la creación transaccional ya implementada por MOD-06 a MOD-10. El alcance incluye bandeja in-app, lectura individual y actualización foreground con Supabase Realtime.

La entrega push Android usa Expo Push Service sobre FCM v1 y una Supabase Edge Function. `device_push_tokens` conserva únicamente tokens revocables asociados al propietario autenticado. Una falla o ausencia del canal push nunca afecta la fila canónica ni bloquea el proceso de negocio.

## Requisitos funcionales

### RF-097 — Bandeja canónica del destinatario

El sistema deberá mostrar al usuario autenticado únicamente sus filas de `notifications`, sin ejemplos hardcodeados.

**Criterios de aceptación**

- El destinatario se deriva de `auth.uid()` y no de un parámetro cliente.
- Las filas provienen de PostgreSQL y contienen título, cuerpo, tipo, estado de lectura y fecha canónicos.
- Una cuenta anónima, no confirmada, suspendida o desactivada no puede usar el contrato.
- No se muestran filas pertenecientes a otro perfil.

### RF-098 — Eventos existentes

La bandeja deberá representar los tipos ya producidos por MOD-06 a MOD-10: `service_request_created`, `quote_accepted`, `booking_created`, `booking_started`, `booking_completion_requested`, `booking_completed`, `review_received` y `message_received`.

**Criterios de aceptación**

- El texto español persistido se conserva sin reinterpretar reglas del evento.
- Cada tipo conocido tiene iconografía coherente con el sistema visual.
- Un tipo desconocido se conserva con icono neutro y no obtiene navegación inventada.
- No se agregan eventos nuevos a transacciones existentes.

### RF-099 — Orden y paginación deterministas

El sistema deberá listar las notificaciones más recientes primero mediante paginación keyset acotada.

**Criterios de aceptación**

- El orden es `created_at DESC, id DESC`.
- El cursor incluye ambos valores; un cursor incompleto se rechaza.
- Cada página admite de 1 a 50 filas y la interfaz usa 20.
- Páginas consecutivas no omiten ni duplican filas aun cuando varias comparten timestamp.

### RF-100 — Lectura individual y contador real

El destinatario deberá poder marcar una notificación como leída y consultar su cantidad real de no leídas.

**Criterios de aceptación**

- `read_at IS NULL` significa no leída y un timestamp PostgreSQL significa leída.
- Solo el propietario puede ejecutar la transición.
- La operación es idempotente y no permite enviar `read_at` desde el cliente.
- El contador se calcula en servidor sobre las filas canónicas del propietario.
- No se implementan borrado masivo, expiración ni retención.

### RF-101 — Navegación segura

Una notificación deberá ofrecer navegación solo cuando su entidad relacionada corresponde a una pantalla existente y soportada.

**Criterios de aceptación**

- `service_request` dirige al detalle de solicitud, `booking` al detalle de contratación y `conversation` al chat.
- La asociación se deriva en servidor de la fila canónica.
- `review` y tipos no soportados muestran fallback seguro, sin fabricar rutas.
- La pantalla destino vuelve a validar autorización; la notificación no concede acceso.

### RF-102 — Sincronización foreground

La bandeja deberá actualizarse en primer plano mediante Supabase Realtime y reconciliación RPC.

**Criterios de aceptación**

- La suscripción observa `INSERT` y `UPDATE` de `notifications` filtrados por el perfil autenticado.
- Cada evento y reconexión dispara lectura canónica; no se confía en el payload Realtime para renderizar.
- La mezcla deduplica por `notification_id` y conserva el orden determinista.
- El canal se elimina al desmontar la pantalla.
- El contador se vuelve a derivar del servidor.

### RF-103 — Estados y actualización de interfaz

La aplicación deberá ofrecer carga, vacío, error/reintento, pull-to-refresh, carga anterior y estado de conexión en español.

**Criterios de aceptación**

- No se confunde vacío con error o carga.
- Un error recuperable ofrece reintento sin eliminar filas ya cargadas.
- Pull-to-refresh reemplaza la vista por la primera página canónica.
- La lista distingue visual y accesiblemente filas leídas/no leídas.

### RF-104 — Entrada y badge

La aplicación deberá ofrecer una entrada accesible al centro de notificaciones desde el encabezado principal.

**Criterios de aceptación**

- El botón tiene etiqueta accesible y abre la ruta protegida `/notifications`.
- El badge usa el contador real del servidor, se oculta en cero y limita su representación visual a `99+`.
- La entrada no sustituye la navegación existente al perfil.

### RF-105 — Privacidad del payload

Los contratos de bandeja deberán exponer solo el allowlist necesario para presentar y navegar.

**Criterios de aceptación**

- No se devuelven `profile_id`, coordenadas, dirección exacta, correo ni contenido de mensaje escrito por usuarios.
- El preview de `message_received` usa el cuerpo genérico existente.
- No se conceden `INSERT`, `UPDATE` o `DELETE` directos sobre `notifications`.
- El cliente no incluye credenciales privilegiadas.

### RF-106 — Independencia de canales de entrega

La notificación canónica deberá permanecer disponible independientemente de push u otro canal futuro.

**Criterios de aceptación**

- Inbox, lectura y Realtime funcionan sin proveedor push.
- MOD-11 no materializa `device_push_tokens` hasta aprobar proveedor, alta/revocación y despacho.
- No se solicita permiso Android ni se registra token en esta implementación.
- Una futura falla de entrega no deberá eliminar ni revertir la fila canónica.

### RF-192 — Marcar todas las notificaciones como leídas

El destinatario podrá marcar en una sola acción todas sus notificaciones pendientes como leídas. **Aceptación:** la identidad se deriva de `auth.uid()`, solo se actualizan filas propias con `read_at IS NULL`, PostgreSQL asigna un mismo timestamp, la repetición devuelve cero cambios y no se modifican contenido, destino ni filas de otra cuenta. La interfaz muestra la acción únicamente cuando el conteo canónico es mayor que cero y actualiza lista y contador sin simular registros.

### RF-202 — Consentimiento push contextual

La aplicación Android ofrecerá activar avisos desde el centro de notificaciones, sin solicitar permiso al primer arranque. **Aceptación:** el sistema explica su utilidad antes de abrir el diálogo nativo, una negativa no bloquea la aplicación, y cuando Android ya no permite preguntar se ofrece abrir ajustes.

### RF-203 — Registro y revocación del dispositivo

Un perfil activo y confirmado podrá registrar su `ExpoPushToken` y revocarlo al cerrar sesión. **Aceptación:** PostgreSQL deriva el propietario de `auth.uid()`, valida plataforma/formato, aplica unicidad global, reactiva el mismo token sin duplicarlo y permite trasladarlo de forma segura cuando cambia la cuenta autenticada en el dispositivo.

### RF-204 — Entrega sobre la notificación canónica

Cada `INSERT` de un tipo permitido en `notifications` podrá activar el despacho a los dispositivos vigentes del destinatario. **Aceptación:** el webhook es asíncrono, la Edge Function valida un secreto, vuelve a leer fila y tokens con credenciales servidor, agrupa hasta 100 mensajes por solicitud y no modifica ni revierte la transacción original si el proveedor falla.

### RF-205 — Apertura segura desde Android

Al tocar un aviso, la aplicación recuperará la fila canónica mediante su identificador. **Aceptación:** el payload contiene únicamente `notificationId`, la RPC devuelve solo una fila propia, el destino se deriva en servidor mediante el allowlist existente y la pantalla final vuelve a aplicar su autorización.

### RF-206 — Canales Android del producto

Android separará `Mensajes` de `Servicios y contrataciones`. **Aceptación:** ambos canales usan nombres y descripciones en español, el mensaje usa prioridad alta, los demás eventos prioridad normal, y el icono monocromático corresponde al oso de la marca con color primario.

## Requisitos no funcionales

### RNF-063 — Autorización en base de datos

Los límites de propietario y cuenta activa/confirmada deberán cumplirse en PostgreSQL, no solo en UI.

**Criterios de aceptación:** RLS limita SELECT; RPCs `SECURITY DEFINER` fijan `search_path = ''`, derivan `auth.uid()` y tienen grants mínimos.

### RNF-064 — Privacidad por minimización

Los contratos deberán devolver solo datos necesarios para la bandeja.

**Criterios de aceptación:** el allowlist de diez campos no contiene ubicación privada, correo ni cuerpo de chat.

### RNF-065 — Consistencia e idempotencia

La actualización de lectura y la reconciliación deberán tolerar repetición.

**Criterios de aceptación:** marcar dos veces conserva `read_at`; la mezcla cliente deduplica; los cursores excluyen la fila frontera.

### RNF-066 — Rendimiento acotado

La lectura y el conteo deberán usar consultas acotadas e índices por destinatario.

**Criterios de aceptación:** existen índices `(profile_id, created_at DESC, id DESC)` general y parcial para no leídas; límites máximos se validan.

### RNF-067 — Accesibilidad y coherencia Android

Los controles deberán respetar el diseño móvil existente y ofrecer semántica accesible.

**Criterios de aceptación:** botones y filas declaran roles/etiquetas, los estados no dependen solo del color y se conservan touch targets existentes.

### RNF-068 — Localización temporal

La presentación deberá usar español y la zona semántica `America/La_Paz`.

**Criterios de aceptación:** tiempos recientes son relativos en español; fechas anteriores usan `es-BO` y `America/La_Paz`; PostgreSQL conserva `timestamptz`.

### RNF-069 — Recuperación de conectividad

La pérdida/reconexión no deberá producir duplicados ni convertir Realtime en fuente de verdad.

**Criterios de aceptación:** el estado de canal se informa, la reconexión consulta filas posteriores al cursor y vuelve a obtener la primera página/contador.

### RNF-119 — Independencia y degradación segura

Push es un transporte opcional: bandeja, lectura, Realtime y operaciones de negocio continúan si Expo, FCM, el webhook o el permiso Android no están disponibles.

### RNF-120 — Secreto y privilegios mínimos

El móvil no contiene `service_role`, credenciales FCM ni secreto del webhook. La función de despacho verifica un secreto de al menos 32 caracteres y las credenciales se administran fuera de Git.

### RNF-121 — Privacidad del payload

El payload push no contiene correo, teléfono, ubicación, dirección, monto ni contenido escrito por usuarios; contiene exclusivamente el UUID canónico de la notificación.

### RNF-122 — Ciclo de vida del token

El token se actualiza al iniciar una sesión con permiso vigente, se revoca al cerrar sesión y se invalida cuando Expo informa `DeviceNotRegistered`.

### RNF-123 — Compatibilidad Android

La integración utiliza `expo-notifications` compatible con Expo SDK 57, FCM v1, canales Android y un APK nativo; no depende de Expo Go.

### RNF-124 — Entrega acotada y observable

El despacho limita lotes a 100 dispositivos, reintenta de forma acotada respuestas 429/5xx y registra solo identificadores técnicos, conteos y códigos de error, sin secretos ni contenido privado.

## Trazabilidad

`RF-097..RF-106` + `RNF-063..RNF-069` → `MOD-11` → migración `20261004020000_mod11_notifications.sql` → `TEST-350..TEST-399` → `IMP-013`.

## Decisiones formalizadas y límites

- Proveedor: Expo Push Service con transporte FCM v1 para Android.
- Despacho: Database Webhook `notifications INSERT` → Edge Function autenticada por secreto.
- Consentimiento: acción explícita dentro del centro de notificaciones.
- Ciclo de token: alta/reasignación idempotente, actualización por sesión, revocación al salir e invalidación técnica.
- La retención/borrado de la bandeja y preferencias granulares permanecen fuera de esta ampliación.

`RF-202..RF-206`, `RNF-119..RNF-124` → `MOD-11` → `20261220010000_push_notifications.sql` → `TEST-765..TEST-784` → `IMP-064`.

## Ampliación IMP-026 — Aviso accionable en Inicio

### RF-136 — Aviso pendiente único en Inicio
Inicio mostrará un solo aviso compacto cuando la cuenta tenga una notificación no leída que requiere acción. **Aceptación:** se integra en el flujo vertical, no cubre cabecera ni navegación y desaparece cuando no hay pendientes.

### RF-137 — Selección y conteo veraz
La aplicación elegirá el pendiente más urgente según una prioridad fija por tipo (confirmar finalización, cotización recibida, solicitud recibida, perfil laboral observado, cotización aceptada, contratación programada, trabajo iniciado, mensaje, reseña, consulta de soporte, perfil aprobado). **Aceptación:** con más de un pendiente muestra «Tienes N pendientes»; si la página revisada (50) está llena muestra «N o más». `booking_completed` no se considera accionable.

### RF-138 — Eventos nuevos sin sistema duplicado
PostgreSQL creará `quote_sent` para el cliente al insertar una cotización pendiente (nueva o revisada) y `worker_profile_approved` / `worker_profile_rejected` para el dueño al cambiar `approval_status`. **Aceptación:** triggers `SECURITY DEFINER`, sin monto, dirección, revisor, notas ni motivo en el cuerpo; el texto almacenado de MOD-08 deja de decir «profesional».

### RF-139 — Destinos seguros
La navegación usa solo `navigation_target_type/id` del allowlist (`service_request`, `booking`, `conversation`, `worker_profile`, `support_ticket`); `review` se resuelve al booking solo para el trabajador dueño. **Aceptación:** nunca se construye una ruta desde el cuerpo; sin destino disponible se abre el centro de notificaciones con un mensaje claro.

### RF-140 — Lectura y sincronización
Al abrir el aviso se usa `mark_my_notification_read` (idempotente) y se navega; Realtime dispara la relectura canónica de la bandeja. **Aceptación:** carga, vacío y error no bloquean Inicio; el error ofrece «Reintentar».

### RNF-087 — Copia controlada
El aviso usa textos fijos por tipo en español natural; el cuerpo almacenado no se renderiza en Inicio.

### RNF-088 — Sin fuga entre cuentas
Las RPC conservan la autorización por `auth.uid()`, cuenta activa y RLS del destinatario; las funciones privadas no son ejecutables por clientes.

| Requisito | Módulo | Migración | Pruebas | Implementación |
|---|---|---|---|---|
| `RF-136..RF-140`, `RNF-087..RNF-088` | `MOD-11` | `20261121010000_actionable_notifications.sql` | `TEST-500..TEST-521` | `IMP-026` |
