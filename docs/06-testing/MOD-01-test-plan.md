# Contrátame! — Plan de pruebas de MOD-01

**Módulo:** `MOD-01`  
**Casos:** `TEST-001..TEST-025`  
**Implementación:** `IMP-001`  
**Estado:** Implementado; resultados registrados en `IMP-001`

## 1. Estrategia

- Unitarias Jest: normalización, validación, evaluación de acceso, frescura de confirmación y almacenamiento seguro nativo.
- Base de datos: migración reproducible y suite pgTAP de 18 aserciones ejecutable con `supabase test db`.
- Integración manual en Supabase de desarrollo: Auth, email, trigger, RLS y restauración real.
- Estática: TypeScript, lint, Expo config, secretos y trazabilidad.

No se usan credenciales reales ni secretos de producción. La automatización E2E integral permanece pendiente.

## 2. Casos

| ID | Escenario y resultado esperado | Requisitos | Evidencia |
|---|---|---|---|
| `TEST-001` | Registro válido crea una identidad por correo sin sesión protegida previa a confirmación. | `RF-001`, `RF-003` | Integración manual |
| `TEST-002` | Registro inválido o rechazado no muestra éxito ni concede acceso. | `RF-001`, `RNF-001` | Unit/Jest + manual |
| `TEST-003` | Trigger crea un perfil con UUID compartido, metadata normalizada y estado `active`. | `RF-002`, `RNF-002` | DB/integración |
| `TEST-004` | PK/FK y transacción impiden perfil duplicado, huérfano o alta parcial. | `RF-002`, `RNF-002` | DB |
| `TEST-005` | Login correcto de correo confirmado restaura identidad y perfil. | `RF-004`, `RF-006` | Integración manual |
| `TEST-006` | Credenciales erróneas o correo no confirmado no acceden; una comprobación usa el usuario Auth fresco aunque la sesión local siga obsoleta, y la ruta de verificación se abandona al cambiar de estado. | `RF-003`, `RF-004` | Unit/integración manual |
| `TEST-007` | Logout local retira rutas/operaciones protegidas sin borrar datos. | `RF-005` | Manual |
| `TEST-008` | Sesión válida se restaura al reabrir; en nativo el payload cifrado admite valores mayores al tamaño práctico directo de SecureStore. | `RF-006`, `RNF-003` | Unit/manual |
| `TEST-009` | Sesión ausente, inválida o expirada termina en login. | `RF-006`, `RNF-001` | Unit/manual |
| `TEST-010` | Cuenta confirmada lee solo su perfil y el correo proviene de Auth. | `RF-007`, `RNF-004` | RLS/manual |
| `TEST-011` | Cuenta `active` actualiza nombre, apellido o teléfono y cambia `updated_at`. | `RF-008` | RPC/manual |
| `TEST-012` | `anon` no lee ni actualiza perfiles. | `RF-010`, `RNF-001` | DB |
| `TEST-013` | Usuario A no lee el perfil privado de B. | `RF-007`, `RF-010` | RLS/integración |
| `TEST-014` | Usuario A no modifica el perfil de B; no existe `UPDATE` directo. | `RF-008`, `RF-010` | DB/RLS |
| `TEST-015` | Usuario normal no cambia estado, id, avatar, timestamps, correo ni contraseña por la RPC. | `RF-008`, `RF-010` | DB/RPC |
| `TEST-016` | Cuenta normal actúa como cliente sin tabla o rol `customer`. | `RF-009` | Revisión de esquema |
| `TEST-017` | Registro no crea `worker_profiles`. | `RF-009` | Integración/esquema |
| `TEST-018` | Cliente no inserta, actualiza ni elimina `user_roles`. | `RF-009`, `RF-010`, `RNF-001` | DB/RLS |
| `TEST-019` | Constraint acepta solo `active`, `suspended`, `deactivated`. | `RF-010`, `RNF-002` | DB |
| `TEST-020` | Perfil `suspended` conserva Auth pero queda fuera de lectura/edición y rutas protegidas. | `RF-006`, `RF-010` | Unit/RLS/manual |
| `TEST-021` | Perfil `deactivated` conserva Auth pero queda fuera de lectura/edición y rutas protegidas. | `RF-006`, `RF-010` | Unit/RLS/manual |
| `TEST-022` | Revisión no encuentra secretos, `service_role`, contraseñas o tokens versionados; el adaptador nativo cifra el payload y elimina payload/clave al cerrar sesión. | `RNF-003` | Unit/revisión estática |
| `TEST-023` | Typecheck y lint pasan; lógica queda fuera de UI presentacional cuando corresponde. | `RNF-005` | Comandos locales |
| `TEST-024` | Expo/Supabase son el stack único; Expo config es válida y la migración es reproducible. | `RNF-006` | Revisión/comandos |
| `TEST-025` | Requisitos, módulo, pruebas e `IMP-001` mantienen referencias consistentes. | `RNF-007` | Revisión documental |

## 3. Matriz de validaciones de entrada

| Dato | Válido | Inválido que debe rechazarse |
|---|---|---|
| `first_name` | Unicode recortado, 2–50 caracteres | 0–1 o más de 50 |
| `last_name` | Unicode recortado, 2–80 caracteres | 0–1 o más de 80 |
| `phone` | vacío o `+` con 8–15 dígitos tras normalizar espacios, puntos, guiones y paréntesis | número local sin `+`, letras, longitud fuera del rango |
| `email` | valor recortado con forma de correo; validación definitiva por Supabase | formato inválido |
| `password` | 8 o más caracteres | 0–7 caracteres |
| confirmación | idéntica a la contraseña | distinta |

Las validaciones críticas de nombres y teléfono se repiten en el trigger/RPC; la coincidencia de contraseñas es solo UI porque la confirmación no se persiste.

## 4. Ejecución

```powershell
Set-Location apps/mobile
npm run typecheck
npm run lint
npm run test:ci
npx expo config --type public

Set-Location ../..
npx supabase test db
git diff --check
```

`supabase test db` necesita Docker y una pila local iniciada. Si el ambiente no lo permite, debe figurar como no ejecutado y no como aprobado.

**Evidencia 2026-09-17:** después de `npx supabase db reset --local`, la suite MOD-01 emitió un plan pgTAP válido y aprobó 18/18 aserciones. No se modificó la migración MOD-01.

## 5. Criterio de salida

Todos los controles disponibles deben pasar; cualquier integración que requiera credenciales, entrega real de email, proyecto remoto o Docker debe quedar explícitamente pendiente. Ninguna revisión estática sustituye las pruebas reales de RLS y Auth.

## Ampliación IMP-029 — Foto de perfil (TEST-580..TEST-614)

| ID | Caso | Tipo | Estado |
| --- | --- | --- | --- |
| TEST-580..TEST-585 | Bucket privado, límite 2 MB, MIME permitidos, SECURITY DEFINER, sin acceso anon a RPC/ayudantes, sin política UPDATE | pgTAP | Pasa |
| TEST-586..TEST-587 | Fixture: reseña con nombre (A) y anónima (B) | pgTAP | Pasa |
| TEST-588..TEST-592 | Ruta de otra carpeta, objeto inexistente y URL rechazados; reemplazo devuelve la ruta anterior | pgTAP | Pasa |
| TEST-593..TEST-595 | Subida a carpeta ajena denegada; propia permitida; avatar vigente no borrable | pgTAP | Pasa |
| TEST-596..TEST-606 | Lectura por terceros: trabajador público sí, avatar reemplazado no, reseñador con nombre sí, cliente solo anónimo no; `reviewer_avatar_path` null en anónimas; proyección de trabajadores acotada | pgTAP | Pasa |
| TEST-607..TEST-608 | `clear_my_avatar` devuelve y borra la ruta | pgTAP | Pasa |
| TEST-609 | `avatar-model.test.ts`: validación MIME/tamaño/dimensión, recorte, rutas propias, iniciales | Jest | Pasa |
| TEST-610 | `avatar-service.test.ts`: subida, limpieza del anterior, rollback, no borrar rutas ajenas, tamaño, URL firmadas en caché | Jest | Pasa |
| TEST-611 | `pending-avatar.test.ts`: solo mismo correo, una vez, caducidad y datos corruptos | Jest | Pasa |
| TEST-612 | `UserAvatar.test.tsx`: iniciales, imagen firmada, error de carga, URL denegada, vista previa local | Jest | Pasa |
| TEST-613 | `ReviewCard.test.tsx`: avatar en reseña con nombre, nunca en anónima | Jest | Pasa |
| TEST-614 | `review-model.test.ts`: `reviewer_avatar_path` se descarta en anónimas | Jest | Pasa |

Pruebas manuales pendientes: selector de fotos y recorte en Android real, subida diferida tras confirmar el correo, permisos denegados.

## Ampliación IMP-037 — Avatares contextuales

| ID | Escenario | Tipo | Estado |
| --- | --- | --- | --- |
| TEST-720 | `avatar-service.test.ts`: normaliza únicamente rutas válidas devueltas por `get_context_avatar_paths` | Jest | Pasa |
| TEST-721 | `context_profile_avatars.test.sql`: contrato seguro, permisos, cliente y trabajador obtienen únicamente el avatar de su contraparte; tercero y `anon` son rechazados; lectura privada autorizada, tipo válido y consulta limitada a 50 contextos (13 aserciones) | pgTAP | Pasa |
| TEST-722 | Chat, solicitudes, trabajos, favoritos y reportes muestran foto o iniciales y conservan navegación | Android manual | Pendiente |

## Ampliación IMP-031 — Acceso recordado y biometría (TEST-660..TEST-689)

| ID | Escenario | Tipo | Estado |
| --- | --- | --- | --- |
| TEST-660..TEST-665 | `access-lock.test.ts`: periodo de gracia, sin re-bloqueo sin biometría/cuenta inactiva/bloqueo previo, clasificación de resultados nativos, cuándo ofrecer biometría, mensajes, sesión expirada vs. error de red | Jest | Pasa |
| TEST-666..TEST-670 | `auth-storage.native.test.ts`: valor corrupto o sin clave → nulo y limpieza; sin recordar → solo memoria y purga de la copia antigua; con recordar → persistencia cifrada; desactivar/activar persistencia | Jest | Pasa |
| TEST-671..TEST-678 | `device-security.test.ts`: cambio de firma biométrica, biometría ya no registrada, restos tras reinstalar, instalación limpia, borrar todo al desactivar/olvidar, mapeo de errores nativos, error nativo → `unavailable` | Jest | Pasa |
| TEST-679..TEST-686 | `auth-access-lifecycle.test.tsx`: re-bloqueo tras la gracia y no antes; «inactive» no bloquea; cambio de biometría en primer plano y al iniciar; sesión expirada; cuenta suspendida; re-consulta del estado al desbloquear; cancelar conserva el bloqueo; «Usar contraseña» no desactiva biometría; almacenamiento en memoria elegido antes de crear la sesión; «Dejar de recordar» | Jest | Pasa |
| TEST-687..TEST-689 | `BiometricUnlockScreen.test.tsx`: una sola solicitud automática y sin repetir tras cancelar; tras 3 fallos solo contraseña; bloqueo del sensor oculta la opción | Jest | Pasa |

Pruebas manuales pendientes (NO REALIZADAS): Android real con huella registrada/eliminada, bloqueo del sensor por intentos, segundo plano > 30 s, reinstalación en iOS con llavero persistente, expiración real del refresh token.

## Ampliación IMP-032 — Registro por pasos y aceptación (TEST-690..TEST-719)

| ID | Escenario | Tipo | Estado |
| --- | --- | --- | --- |
| TEST-690..TEST-705 | `legal_consent.test.sql`: tablas con RLS y sin acceso directo; RPC no ejecutables por `anon`; `SECURITY DEFINER` + `search_path`; aceptación del alta registrada; alta sin aceptación no bloqueada; versión desconocida no registrada; inmutabilidad; estado aceptado/no aceptado; versión no vigente rechazada; aceptación en la app idempotente; cuenta suspendida rechazada | pgTAP | Pasa |
| TEST-706..TEST-713 | `sign-up-flow.test.ts`: siete pasos, navegación, progreso, validación de acceso y datos personales (negativos), aceptación obligatoria, destino de errores del servidor, sin términos prohibidos | Jest | Pasa |
| TEST-714..TEST-717 | `SignUpWizard.test.tsx`: bienvenida «cliente» sin rol y enlaces legales; Continuar bloqueado con datos inválidos y valores conservados al volver; aceptación obligatoria, un solo envío con versiones, «Creando» → «Cuenta creada» → verificación; correo ya registrado vuelve a «Datos de acceso» | Jest | Pasa |
| TEST-718 | `auth-access-lifecycle.test.tsx`: metadatos con aceptación versionada y verificación diferida; correo ya registrado (sin identidades) se informa | Jest | Pasa |
| TEST-719 | `legal-service.test.ts`: versiones de `legal-config`, normalización y errores | Jest | Pasa |

Pruebas manuales pendientes (NO REALIZADAS): teclado y desplazamiento en Android real, botón atrás de Android entre pasos, enlaces legales y regreso con valores intactos, correo de confirmación real.

## Ampliación IMP-058 — Recuperación y cambio de contraseña

| ID | Escenario | Tipo | Estado |
| --- | --- | --- | --- |
| TEST-800 | Contraseña nueva: mínimo 8 caracteres y confirmación idéntica. | Jest | Pasa |
| TEST-801 | Se reconoce la ruta nativa de recuperación y no se confunde con la confirmación normal de correo. | Jest | Pasa |
| TEST-802 | La solicitud normaliza el correo y envía `contratame://reset-password` como retorno. | Jest | Pasa |
| TEST-803 | La actualización usa únicamente `supabase.auth.updateUser`; errores del proveedor se propagan a la UI. | Jest | Pasa |
| TEST-804 | Correo real, apertura del enlace en Android, cambio de contraseña y acceso posterior con la nueva clave. | Android/Supabase remoto | Pendiente manual; URL remota y allow-list ya corregidas |

`contratame://reset-password` ya está autorizado en Supabase Auth y la URL base remota ya no usa localhost. La prueba manual debe confirmar la entrega real, apertura en Android y cambio de clave. La respuesta del formulario no debe diferenciar entre un correo registrado y uno inexistente.

## Ampliación IMP-065 — Endurecimiento de seguridad móvil

| ID | Escenario | Tipo | Estado |
| --- | --- | --- | --- |
| TEST-805 | Solo `contratame://verify-email` y `contratame://reset-password` se reconocen como callbacks; HTTPS ajeno, rutas no registradas y URL con credenciales se rechazan antes de tocar Auth. | Jest | Pasa |
| TEST-806 | Al volver al primer plano sin biometría, una cuenta que pasó a `suspended` pierde perfil local y entra al estado bloqueado. | Jest | Pasa |
| TEST-807 | «Cerrar sesión» invoca Supabase con alcance local explícito. | Jest | Pasa |
| TEST-808 | Las rutas de contraseña, ubicación privada, solicitud y contratación se clasifican para impedir captura; rutas públicas o generales no se bloquean. | Jest | Pasa |
| TEST-809 | En Android real, una captura en cada ruta sensible se bloquea y la vista de Recientes queda vacía; al salir vuelve a permitirse la captura. | Android | Pendiente manual |
