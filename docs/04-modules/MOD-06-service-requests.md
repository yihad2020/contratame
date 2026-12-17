# MOD-06 — Solicitudes directas de servicio

**Estado:** Implementado; validación local automatizada aprobada, dry-run vinculado bloqueado y Android real diferido  
**Requisitos:** `RF-049..RF-057`, `RNF-033..RNF-038`  
**Pruebas:** `TEST-140..TEST-179`  
**Registro:** `IMP-008`

## 1. Objetivo y responsabilidades

MOD-06 implementa la primera transacción cliente → worker. El cliente parte de un perfil público elegible, selecciona un servicio real, describe el trabajo, indica preferencias aprobadas y registra la ubicación exacta privada. Cliente y worker reciben listas/detalles propios; el worker no accede a la ubicación exacta antes de booking.

## 2. Modelo congelado materializado

```text
profiles (cliente) ──N service_requests N── worker_profiles
                              │                    │
                              ├──1 service_request_locations
                              ├──1 conversations
                              └──N notifications (una creada en este flujo)

worker_services ──N service_requests
```

La migración materializa exactamente `service_requests`, `service_request_locations`, `conversations` y `notifications` ya definidas en el esquema congelado. No agrega entidades, estados o columnas. `messages` permanece para el módulo de chat futuro.

## 3. Contratos de base de datos

### `create_service_request(...)`

Recibe worker, servicio, descripción, zona, latitud/longitud y los campos congelados opcionales de fecha, hora, presupuesto y dirección. No recibe cliente ni estado. Verifica caller activo/confirmado, worker públicamente elegible, servicio/categoría activos y pertenencia; luego crea solicitud `pending`, ubicación, conversación `active` y notificación dentro de una transacción. Retorna solo `request_id` y `request_status`.

### `list_my_service_requests(p_perspective, p_offset, p_limit)`

Acepta `customer` o `worker`, deriva la participación desde `auth.uid()`, retorna una allowlist sin ubicación exacta y pagina con orden `created_at DESC, id DESC`.

### `get_my_service_request(p_request_id)`

Retorna detalle solo si el caller es cliente propietario o worker destinatario. Dirección y coordenadas se llenan únicamente para el cliente; al worker se devuelven `NULL`.

## 4. Flujo móvil

```text
Explorar → Perfil público → Solicitar servicio
        → elegir servicio + detalles + lugar
        → revisar → RPC atómica → éxito/detalle

Solicitudes → Como cliente | Como profesional → detalle autorizado
```

La ubicación actual requiere una acción explícita. Si el permiso se deniega, el mapa manual permanece disponible. El formulario no solicita fotos, urgencia, contacto ni campos inexistentes.

## 5. Seguridad y privacidad

- Todas las RPC usan `SECURITY DEFINER`, `search_path = ''`, objetos calificados y `auth.uid()`.
- `anon` no tiene acceso; `authenticated` carece de mutaciones directas.
- RLS limita solicitud/conversación a participantes, ubicación al cliente y notificación al receptor.
- El worker solo obtiene zona general antes de booking; una política futura de booking deberá habilitar acceso exacto explícitamente.
- El perfil público y marketplace no cambian y no reciben datos transaccionales.
- No se concede un bypass admin general ni exacto porque el modelo congelado de MOD-06 no define esa operación.

## 6. Estados

El constraint conserva `pending`, `quoted`, `accepted`, `rejected`, `cancelled`, `expired`. MOD-06 crea `pending` y, desde IMP-056, permite al cliente propietario cancelar `pending` o `quoted` antes de un booking. `expires_at` continúa nulo porque no existe una política de expiración aprobada.

### `cancel_my_service_request(uuid)` — ampliación IMP-056

Deriva el cliente desde `auth.uid()`, bloquea la solicitud y exige propiedad, estado `pending`/`quoted` y ausencia de booking. La operación cambia la solicitud a `cancelled`, conserva revisiones de cotización marcando la vigente como `rejected`, cierra la conversación sin borrarla y notifica al trabajador dentro de la misma transacción. Un reintento o un actor incorrecto falla sin duplicar filas.

## 7. Acompañantes sin UI futura

La conversación y notificación se crean porque la operación transaccional congelada las exige. No se implementan mensajes, chat, bandeja de notificaciones, push ni navegación hacia ellas.

## 8. Fuera de alcance

Expiración automática, cancelación o reprogramación de bookings, no-show, disputas, reseñas, push, certificación y pagos. Tampoco se define auto-contratación: no existe una prohibición aprobada en la documentación congelada.

## 9. Validación actual

El reset local aplicó MOD-01 a MOD-06 y pgTAP aprobó **6 archivos / 331 aserciones**, incluidas **68/68** de MOD-06. Aprobaron TypeScript, ESLint, Jest (**8 suites / 82 pruebas**), Expo Doctor (**21/21**), alineación de dependencias, export web y `git diff --check`; sus avisos LF/CRLF son informativos.

El `db push --dry-run` no se ejecutó: el entorno rechazó contactar el proyecto vinculado por destino externo no verificado. No se intentó eludir el control y no se aplicó ninguna migración remota. Integración real con Supabase de desarrollo y Android permanecen diferidas.

## 10. Seguimiento visual de la solicitud — IMP-060

El detalle participante incorpora un seguimiento compacto de las etapas ya existentes: solicitud enviada, cotización y trabajo contratado. El texto cambia según la perspectiva cliente/trabajador y el estado real devuelto por PostgreSQL. `rejected`, `cancelled` y `expired` se muestran como resultados terminales sin inventar una transición posterior. Esta presentación no muta datos, no agrega estados y no sustituye las acciones controladas de MOD-07 y MOD-08.

## Ampliación IMP-056 — validación de cancelación

La reconstrucción local aplicó 27 migraciones desde cero. MOD-06 aprobó 83/83 aserciones y la suite completa aprobó 25 archivos / 1.127 pruebas. TypeScript, ESLint y las 61 suites / 411 pruebas móviles también aprobaron. El lint de `public`, `private` y `backup` no encontró errores. La migración no se desplegó al proyecto remoto.

## Ampliación IMP-028 — Perspectiva única (RF-146..RF-150)

- Migración `20261121030000_worker_perspective_eligibility.sql`: `private.is_current_user_eligible_worker()`, `public.get_my_worker_mode_eligibility()` → `(is_eligible boolean, worker_id uuid)`, y reemplazo de `list_my_service_requests` / `list_my_bookings` con el mismo contrato y la rama `worker` restringida a trabajadores elegibles.
- Móvil: `src/modules/perspective/` (`PerspectiveProvider`, `usePerspective`, `PerspectiveSwitch`, `perspective-model`, `perspective-service`). El proveedor envuelve `app/(app)/_layout.tsx`; la preferencia se guarda en AsyncStorage con la clave `contratame.perspective.<profileId>` (no es dato sensible ni autorización).
- `ServiceRequestsScreen` y `BookingsScreen` leen el modo del contexto; el aviso de Inicio filtra por audiencia según el modo.
