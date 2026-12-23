# MOD-01 — Autenticación y perfiles de usuario

**Estado:** Primera implementación  
**Requisitos:** `RF-001..RF-011`, `RF-193..RF-195`, `RNF-001..RNF-008`, `RNF-113`
**Pruebas:** `TEST-001..TEST-025`  
**Registro:** `IMP-001`, `IMP-023`, `IMP-058`

## 1. Objetivo y responsabilidades

MOD-01 proporciona la base previa a toda funcionalidad de trabajador:

- registro e inicio de sesión por correo/contraseña con Supabase Auth;
- confirmación y reenvío de correo;
- cierre y restauración de sesión móvil;
- acceso recordado opcional y bloqueo biométrico local en dispositivos compatibles;
- aprovisionamiento automático del perfil general;
- lectura del perfil propio y edición controlada de nombre, apellido y teléfono;
- evaluación cerrada de correo confirmado, perfil existente y estado de cuenta;
- separación de cliente, futura capacidad de trabajador y privilegios administrativos.

## 2. Modelo de identidad

```text
Supabase Auth                         Contrátame!
auth.users                            public.profiles
id ────────────────────────────────► id (PK y FK, 1:1)
email + credenciales                  first_name, last_name, phone
email_confirmed_at                    avatar_path, account_status
```

`auth.users` es externa y autoritativa para identidad, correo, contraseña y sesión. Un trigger `AFTER INSERT`, `SECURITY DEFINER` y con `search_path` vacío toma de `raw_user_meta_data` solo nombre, apellido y teléfono, valida esos datos y crea el perfil `active`. El fallo del perfil aborta el alta completa.

Todo usuario normal puede ser cliente sin rol persistido. `worker_profiles` agregará más adelante la capacidad profesional. `user_roles` representa privilegios administrativos separados; MOD-01 crea su estructura congelada, pero no asigna ni administra roles.

## 3. Flujos

### Registro y verificación

```text
Formulario válido → auth.signUp(metadata) → auth.users
                                      └→ trigger → profiles(active)
                         ↓
              correo de confirmación
                         ↓
       enlace contratame://verify-email → sesión → evaluación de acceso
```

No se realiza consulta de correo previa al alta. Supabase determina la respuesta para cuentas existentes. El reenvío usa el control de frecuencia de Supabase, sin temporizador de negocio propio. La acción “Ya lo verifiqué” obtiene un usuario actualizado mediante Supabase Auth; si ya fue confirmado, reevalúa el estado y el perfil antes de salir de la pantalla de verificación.

### Sesión y navegación

```text
sin sesión ───────────────► login/registro
sesión no confirmada ─────► verificar correo
confirmada + sin perfil ──► error cerrado
confirmada + active ──────► inicio/perfil
confirmada + suspended ───► pantalla bloqueada
confirmada + deactivated ─► pantalla bloqueada
```

La navegación expresa el estado, pero PostgreSQL/RLS sigue siendo la frontera de autorización.

### Acceso recordado y biometría local

```text
login válido + recordar acceso → sesión Supabase cifrada + correo en SecureStore
                    └─ biometría opcional confirmada
                                  ↓ próxima apertura
sesión válida → bloqueo local → huella/biometría correcta → rutas protegidas
                             └→ usar contraseña → cierre local → login
```

La aplicación no guarda la contraseña. La biometría protege la apertura local de una sesión que Supabase todavía considera válida; no crea una identidad alternativa ni reemplaza RLS, el estado de cuenta o la autenticación del servidor. El cierre explícito elimina el atajo biométrico.

**IMP-031 (auditoría):** sin «Recordar acceso» la sesión vive solo en memoria (`RememberAwareAuthStorage`); el bloqueo vuelve tras 30 s en segundo plano; la pantalla de desbloqueo pide una sola vez y cae a la contraseña tras cancelar, bloqueo del sensor, indisponibilidad o 3 fallos; un cambio de biometría, una reinstalación con restos en el llavero o una sesión expirada exigen la contraseña con aviso; «Usar correo y contraseña» ya no desactiva la biometría. Reglas puras en `src/modules/auth/access-lock.ts`. Limitación: `expo-local-authentication` no detecta una huella nueva del mismo tipo.

**IMP-045 (corrección de persistencia):** el flujo de acceso confirma en SecureStore las preferencias de acceso recordado y biometría después de que Supabase autentica, aunque el evento `SIGNED_IN` se reciba antes de que termine `signInWithPassword`. Si esa confirmación local falla, se revierte la sesión local para evitar un estado parcialmente recordado o sin la protección elegida. La contraseña continúa sin almacenarse.

### Perfil propio

- Estado: RPC mínima para conocer el estado propio después de confirmar el correo.
- Lectura: `SELECT` de la propia fila, con correo confirmado y estado `active`.
- Edición: RPC `update_my_profile`, solo para cuenta confirmada y `active`.
- Campos editables: `first_name`, `last_name`, `phone`.
- Campos no editables: `id`, correo, contraseña, `avatar_path`, `account_status`, timestamps y roles.

## 4. Componentes implementados

| Componente | Responsabilidad |
|---|---|
| `apps/mobile/src/app` | Rutas Expo Router y estados visibles. |
| `modules/auth` | Sesión, deep link, validación y evaluación de acceso. |
| `modules/auth/device-security.*` | Preferencias protegidas, disponibilidad y desafío biométrico nativo, con degradación web. |
| `modules/profile` | Lectura de perfil y RPC de actualización. |
| `lib/supabase.ts` y `lib/auth-storage.*` | Cliente público; sesión nativa cifrada mediante `LargeSecureStore` y adaptador web separado. |
| `supabase/config.toml` | Confirmación por correo y contraseña mínima local. |
| Migración MOD-01 | Tablas congeladas, trigger, funciones, grants y RLS. |

## 5. Seguridad y RLS

- `anon` no tiene acceso a `profiles` ni `user_roles`.
- `authenticated` puede seleccionar solo su perfil y solo si Auth confirma el correo.
- No se concede `INSERT`, `UPDATE` o `DELETE` directo sobre `profiles`.
- El único cambio de perfil del cliente pasa por una función controlada que verifica propietario, confirmación y estado `active`.
- `authenticated` no puede leer ni mutar `user_roles`.
- Las funciones privilegiadas fijan `search_path = ''` y califican sus objetos por esquema.
- Un JWT todavía válido no evita el bloqueo por estado: la base consulta `profiles.account_status` en cada operación protegida.
- No se usa el mecanismo de ban de Auth para representar `suspended` o `deactivated`.
- En Android/iOS, el patrón oficial `LargeSecureStore` guarda el valor cifrado en AsyncStorage y solo la clave AES-256 en Expo SecureStore, evitando almacenar directamente sesiones grandes en SecureStore. Web conserva un adaptador AsyncStorage explícito.
- Las preferencias de acceso recordado se guardan en SecureStore; solo contienen correo y banderas. La contraseña nunca se persiste.
- Una sesión con biometría activa queda detrás de un bloqueo local antes de montar la navegación protegida.

## 6. Fuera de alcance

Perfiles y aprobación de trabajadores; servicios, ubicación y portafolio; búsqueda pública; solicitudes, cotizaciones, reservas y reseñas; chat y notificaciones; certificación y pagos; panel administrativo; asignación de roles o estados; cambio de correo; avatar/Storage; cierre global; eliminación o reactivación de cuentas.

## 7. Configuración operativa

1. Copiar `apps/mobile/.env.example` a `.env` y completar URL y clave publicable de Supabase.
2. Registrar `contratame://verify-email` en las URL de redirección del proyecto remoto.
3. Aplicar la migración en un entorno de desarrollo reproducible.
4. No usar una clave `service_role` en Expo.
5. Registrar también `contratame://reset-password` como URL de redirección adicional en Supabase Auth.

La configuración remota usa `contratame://verify-email` como URL base y autoriza explícitamente tanto `contratame://verify-email` como `contratame://reset-password`; no debe conservar `localhost` en producción. Las plantillas HTML de confirmación y recuperación están versionadas en `supabase/templates/`. En Supabase Free solo pueden activarse después de configurar un proveedor SMTP propio; el proveedor predeterminado no permite modificar plantillas ni retirar su remitente.

## 8. Decisiones todavía pendientes

Permanecen pendientes solo los comportamientos enumerados en la sección 4 del documento de requisitos. No deben bloquear ni expandir esta primera implementación.

## Ampliación IMP-029 — Foto de perfil (RF-151..RF-157)

- Migración `20261121040000_profile_avatars.sql`: bucket privado `avatars` (2 MB, JPEG/PNG/WebP); `private.avatar_path_pattern`, `private.can_read_avatar_object`; políticas `avatars_objects_select_allowed`, `avatars_objects_insert_owner`, `avatars_objects_delete_owner_unused`; RPC `set_my_avatar(text)`, `clear_my_avatar()`, `get_worker_avatar_paths(uuid[])`; `get_public_worker_reputation` agrega `reviewer_avatar_path`.
- Móvil: `src/modules/avatar/` (`avatar-model`, `avatar-service`, `pending-avatar`, `use-avatar-url`, `use-worker-avatars`, `UserAvatar`, `AvatarEditor`, `SignUpAvatarPicker`, `PendingAvatarUploader`). Usa `expo-image-picker` y `expo-image-manipulator` ya instalados; sin dependencias nuevas.

## Ampliación IMP-037 — Identidad visual contextual (RF-158, RNF-093)

- Migración `20261122010000_context_profile_avatars.sql`: `get_context_avatar_paths(text, uuid[])` devuelve únicamente la ruta del avatar asociada a una solicitud, contratación, conversación o reporte que el usuario puede consultar.
- La política privada de Storage permite a los participantes de una solicitud leer el avatar vigente de su contraparte, pero no convierte las fotos de clientes en información pública.
- Móvil: `use-context-avatars` aplica la misma identidad visual en Solicitudes, Mis trabajos, Chat y Mis reportes; cada mensaje de usuario coloca la foto o iniciales de su remitente junto a la burbuja. Favoritos y selección de trabajador reutilizan la proyección pública existente.
- `UserAvatar` conserva iniciales como respaldo ante ruta nula, permiso denegado, firma fallida o error de imagen.

## Ampliación IMP-032 — Registro por pasos y aceptación versionada (RF-177..RF-184)

- `src/modules/auth/sign-up/sign-up-flow.ts` (pasos, validación por paso, destino de errores) y `SignUpWizard.tsx`; `app/(auth)/sign-up.tsx` solo lo monta.
- `signUp(input, { legal, deferVerification })` envía `legal_acceptance` en los metadatos y detecta correos ya registrados; `finishSignUp()` pasa a la verificación desde «Cuenta creada».
- Migración `20261121060000_legal_consent.sql`: `legal_document_versions` (semilla `2026-11-21-borrador`), `legal_acceptances` inmutable, trigger `on_auth_user_created_legal_acceptance`, RPC `get_my_legal_acceptance_status` y `accept_current_legal_documents`. Prueba `legal_consent.test.sql` (plan 16) escrita, NO EJECUTADA.
- `src/modules/legal/legal-service.ts` expone el estado y la aceptación en la app. `LegalAcceptanceGate` consulta ese estado al entrar al área autenticada, bloquea las funciones si cambió una versión y registra la aceptación explícita antes de continuar (IMP-062).

## Ampliación IMP-046 — Rediseño de creación de cuenta y verificación

- Solo presentación: `SignUpWizard` conserva pasos, validaciones, aceptación versionada y llamadas de IMP-032. Toda cuenta nueva sigue comenzando como cliente.
- Progreso «Paso X de 4» accesible, foto marcada como opcional, errores junto al campo y datos conservados al volver.
- `classifyAuthFailure()` (`src/modules/auth/auth-feedback.ts`) diferencia red, límite de intentos, enlace vencido y error desconocido; «Reintentar» solo se ofrece ante fallas de red.
- `verify-email.tsx` muestra el correo destino y su estado; «Usar otro correo» pide confirmación y cierra la sesión. `account-error.tsx` explica el caso y ofrece «Reintentar» o «Cerrar sesión».
- Inicio de sesión, «Recordar acceso» y biometría (IMP-045) no cambian. Detalle en `07-implementation-log/IMP-046-account-worker-profile-redesign.md`.

## Ampliación IMP-058 — Recuperación y cambio de contraseña

- `app/(auth)/forgot-password.tsx` solicita el correo con `resetPasswordForEmail` y siempre presenta una respuesta genérica para no revelar si existe la cuenta.
- `deep-link.ts` reconoce `contratame://reset-password` y el evento `PASSWORD_RECOVERY`; la navegación de recuperación tiene prioridad sobre Inicio y no activa el bloqueo biométrico.
- `app/reset-password.tsx` valida la contraseña nueva, usa `updateUser`, elimina cualquier acceso recordado local y cierra la sesión temporal antes de volver al login.
- `app/(app)/change-password.tsx` permite a una sesión activa actualizar la contraseña desde Mi perfil sin cambiar datos del perfil ni guardar la clave.
- No requiere migración ni tablas nuevas: identidad, correo, contraseña y sesión continúan bajo Supabase Auth.

## Ampliación IMP-063 — Distribución Android y correo de Auth

- La aplicación avanza a `1.1.0` con `versionCode 2`; toda entrega posterior debe incrementar ambos valores y conservar el certificado release cuyo SHA-256 está verificado en el registro de implementación.
- Las compilaciones antiguas firmadas con el certificado debug no pueden actualizarse hacia la firma release por una restricción de seguridad de Android. Requieren una desinstalación única; desde la primera instalación release, las actualizaciones conservan datos y sesión si la firma y el `applicationId` no cambian.
- La configuración Auth remota dejó de usar `http://localhost:3000`, autoriza el enlace profundo de recuperación y exige contraseñas de al menos ocho caracteres.

## Ampliación IMP-065 — Revisión de seguridad móvil

- `deep-link.ts` valida protocolo, ruta y ausencia de credenciales antes de intercambiar un código o aceptar tokens de recuperación; enlaces ajenos se ignoran sin alterar la sesión.
- `AuthProvider` revalida `account_status` al volver al primer plano aunque la biometría esté desactivada. La autorización crítica continúa en RLS/RPC y un fallo transitorio de red no destruye una sesión válida.
- El cierre de sesión declara `scope: 'local'`, revoca el token push del dispositivo y desactiva el acceso biométrico local.
- `expo-screen-capture` aplica `FLAG_SECURE` en Android a contraseñas y pantallas con ubicación/dirección exacta privada; al salir se restablece el comportamiento normal.
- La sesión persistente conserva `LargeSecureStore`: payload cifrado en AsyncStorage, clave AES-256 en SecureStore y contraseña nunca almacenada.
- Los permisos de fotos, ubicación y notificaciones son contextuales; si se rechazan, la app mantiene iniciales, selección manual de mapa o bandeja local respectivamente.
