# Contrátame! — Requisitos de MOD-01

## Autenticación y perfiles de usuario

**Módulo:** `MOD-01`  
**Estado:** Aprobado para la primera implementación  
**Implementación:** `IMP-001`, `IMP-023`, `IMP-058`, `IMP-065`

## 1. Reglas aprobadas

- Supabase Auth es la única fuente de identidad, credenciales y correo electrónico.
- El acceso inicial usa correo y contraseña; el correo debe confirmarse antes del acceso protegido.
- Cada alta en `auth.users` aprovisiona exactamente una fila 1:1 en `public.profiles`.
- Los nombres y el teléfono opcional se envían como metadata de registro y se copian al perfil; el correo no se copia.
- Toda cuenta nueva inicia con `account_status = 'active'`.
- Todo usuario normal puede actuar como cliente. Cliente no es un rol exclusivo ni requiere tabla propia.
- La capacidad de trabajador llegará mediante `worker_profiles`; no pertenece a `MOD-01`.
- Los privilegios administrativos permanecen separados en `user_roles` y nunca se aceptan desde el cliente.
- Una sesión válida solo obtiene acceso protegido si el correo está confirmado y el perfil está `active`.
- Las cuentas `suspended` y `deactivated` no acceden a funciones protegidas. `MOD-01` no modifica el estado interno ni el bloqueo de Supabase Auth.

## 2. Requisitos funcionales y aceptación

### RF-001 — Registrar una cuenta por correo y contraseña

La aplicación permitirá registrar una identidad con nombre, apellido, teléfono opcional, correo, contraseña y confirmación de contraseña.

**Aceptación:** nombres recortados de 2–50 y 2–80 caracteres Unicode; correo recortado; teléfono vacío o normalizado a formato internacional `+` y 8–15 dígitos; contraseña mínima de 8 caracteres; confirmación idéntica. Si Supabase rechaza el alta no se muestra éxito. No se consulta previamente si el correo existe ni se almacenan credenciales fuera de Auth.

### RF-002 — Aprovisionar el perfil 1:1

Un trigger `AFTER INSERT` sobre `auth.users` creará `public.profiles` con el mismo UUID.

**Aceptación:** existe una sola fila vinculada; se copian `first_name`, `last_name` y `phone`; `account_status` inicia `active`; `phone` puede ser nulo; no se copia el correo; datos inválidos hacen fallar el alta de forma atómica.

### RF-003 — Confirmar el correo

El usuario deberá confirmar su correo antes del acceso protegido.

**Aceptación:** el registro muestra el estado de verificación; el enlace usa el esquema `contratame://`; se puede reenviar con el mecanismo de Supabase sin cooldown propio; la comprobación manual consulta el usuario actualizado en Supabase Auth y no confía en el usuario de una sesión local obsoleta; tras confirmar se reevalúan perfil y estado de cuenta; sin confirmación no hay acceso protegido.

### RF-004 — Iniciar sesión

La aplicación permitirá iniciar sesión con correo y contraseña mediante Supabase Auth.

**Aceptación:** credenciales aceptadas y correo confirmado producen una sesión; credenciales rechazadas no la producen; un correo sin confirmar conduce al estado de verificación; la UI no decide por sí sola la identidad.

### RF-005 — Cerrar sesión

El usuario podrá cerrar la sesión del cliente actual.

**Aceptación:** se elimina el acceso local a rutas protegidas; no se eliminan identidad ni perfil; no se promete cierre global multidispositivo.

### RF-006 — Restaurar y evaluar la sesión

Al abrir la aplicación se restaurará una sesión persistida que Supabase todavía considere válida.

**Aceptación:** durante la evaluación se muestra carga neutral; una sesión ausente o inválida conduce al login; una sesión confirmada resuelve su perfil; el acceso se decide también por `account_status` sin confiar solo en navegación cliente; en Android/iOS la sesión se persiste cifrada mediante el patrón `LargeSecureStore` documentado por Supabase y en web se usa un adaptador separado.

### RF-007 — Consultar el perfil propio

Un usuario confirmado y `active` podrá consultar exclusivamente su perfil.

**Aceptación:** RLS limita la fila a `auth.uid()`; el correo se obtiene de Auth, no de `profiles`; no se exponen contraseñas ni tokens; un anónimo o usuario distinto no obtiene la fila.

### RF-008 — Actualizar el perfil propio

Una cuenta confirmada y `active` podrá actualizar solo `first_name`, `last_name` y `phone` mediante una operación controlada.

**Aceptación:** se aplican las mismas validaciones del registro; `updated_at` cambia; no hay `UPDATE` directo para el cliente; no se pueden cambiar `id`, correo, contraseña, avatar, estado, timestamps ni roles.

### RF-009 — Mantener el modelo de capacidades

El módulo mantendrá cliente como capacidad por defecto y separará trabajador y administrador.

**Aceptación:** el alta no crea `customer_profiles`, rol `customer`, `worker_profiles` ni `user_roles`; la ausencia de perfil de trabajador no limita la capacidad de cliente; ningún dato de rol enviado por el cliente concede privilegios.

### RF-010 — Aplicar estados y acceso no autorizado

El backend y la aplicación impedirán el acceso protegido a anónimos, correos no confirmados y perfiles no activos.

**Aceptación:** solo se admiten `active`, `suspended`, `deactivated`; el usuario normal no cambia estados ni roles; `suspended` y `deactivated` conservan la sesión Auth si existe, pero no pueden leer/actualizar funciones protegidas; ante perfil ausente se falla de forma cerrada.

### RF-011 — Recordar el acceso y desbloquearlo con biometría

La aplicación Android permitirá recordar opcionalmente el acceso y proteger la restauración de una sesión válida con la biometría configurada en el dispositivo.

**Aceptación:** la opción es explícita; solo se ofrece biometría cuando existe hardware compatible y una credencial biométrica enrolada; se recuerda el correo y la sesión cifrada de Supabase, pero nunca la contraseña; al reabrir una sesión recordada con biometría activa no se montan rutas protegidas antes de verificar la identidad; cancelar o fallar permite usar correo y contraseña; cerrar sesión revoca la sesión local y desactiva el atajo biométrico; plataformas o equipos sin biometría continúan con el flujo convencional.

## 3. Requisitos no funcionales y aceptación

### RNF-001 — Seguridad por defecto

RLS y operaciones controladas aplicarán autorización en PostgreSQL. **Aceptación:** alterar la UI no evita la restricción; no hay inserción arbitraria de perfiles ni mutación normal de roles; existen pruebas negativas.

### RNF-002 — Integridad de identidad y perfil

Se preservará el 1:1 entre `auth.users` y `profiles`. **Aceptación:** UUID compartido, PK/FK y trigger atómico; un perfil ausente no habilita acceso.

### RNF-003 — Protección de secretos y sesiones

No se expondrán secretos privilegiados. **Aceptación:** el cliente usa solo URL y clave publicable mediante variables `EXPO_PUBLIC_*`; `.env` no se versiona; no hay `service_role`, contraseñas ni tokens en código, tablas de negocio o logs; en Android/iOS el valor completo de sesión se cifra antes de persistirlo y la clave se guarda en Expo SecureStore.

### RNF-004 — Privacidad y mínimo privilegio

Se expondrá solo lo requerido. **Aceptación:** perfil propio únicamente; sin listado público; `user_roles` sin acceso del usuario normal; correo no duplicado.

### RNF-005 — Mantenibilidad y tipado

La implementación seguirá Expo/React Native/TypeScript estricto y separación modular. **Aceptación:** rutas presentan UI, servicios encapsulan Supabase y validaciones son reutilizables; `npm run typecheck` y `npm run lint` pasan.

### RNF-006 — Compatibilidad arquitectónica

Se usará el stack congelado sin servicios duplicados. **Aceptación:** Expo Router y Supabase; sin backend, base de datos o autenticación paralelos; configuración reproducible mediante migraciones.

### RNF-007 — Trazabilidad y verificabilidad

Los cambios conservarán trazabilidad. **Aceptación:** `RF-001..011` y `RNF-001..008` se relacionan con `MOD-01`, sus pruebas automatizadas y `IMP-001`/`IMP-023`; fallos o validaciones no ejecutables quedan explícitos.

### RNF-008 — Protección local del acceso recordado

La conveniencia local no debilitará la protección de credenciales. **Aceptación:** no se persiste la contraseña; la sesión mantiene el cifrado nativo de `LargeSecureStore`; las preferencias locales usan SecureStore con acceso restringido al dispositivo desbloqueado; la biometría es una puerta local adicional y no reemplaza la validación de sesión, estado de cuenta, RLS ni Supabase Auth.

## 4. Decisiones que permanecen pendientes o fuera del módulo

- Cambio de correo.
- Cierre global o administración multidispositivo de sesiones.
- Alta, cambio administrativo, reactivación y eliminación/anonimización de cuentas.
- Duración de suspensión y mensajes/contacto de soporte específicos.
- Avatar y políticas de Supabase Storage.
- Proveedores OAuth, teléfono como autenticador y MFA remoto. La biometría local no se considera un segundo factor del servidor.
- Lectura/autogestión de `user_roles` y cualquier panel administrativo.
- Estrategia E2E definitiva y ambiente remoto de pruebas.

## 5. Trazabilidad

| Requisitos | Módulo | Pruebas | Implementación |
|---|---|---|---|
| `RF-001..RF-010` | `MOD-01` | `TEST-001..TEST-025` | `IMP-001` |
| `RF-011` | `MOD-01` | Pruebas unitarias móviles y validación Android | `IMP-023` |
| `RNF-001..RNF-007` | `MOD-01` | `TEST-001..TEST-025` | `IMP-001` |
| `RNF-008` | `MOD-01` | Pruebas unitarias móviles y validación Android | `IMP-023` |

## Ampliación IMP-029 — Foto de perfil (2026-11-21)

| ID | Requisito | Prioridad |
| --- | --- | --- |
| RF-151 | El usuario puede elegir una foto JPEG, PNG o WebP (original ≤ ~10 MB, lado menor ≥ 128 px). La app la recorta en cuadrado, la reduce a 512 × 512 y la comprime a JPEG (≤ 2 MB) antes de subirla, con vista previa, progreso y errores claros. | Alta |
| RF-152 | La foto se sube a `avatars/<auth.uid()>/<uuid>.jpg`; `set_my_avatar` guarda solo la ruta en `profiles.avatar_path` y devuelve la ruta anterior, que se borra después del éxito. Si guardar la ruta falla, se borra el objeto nuevo. | Alta |
| RF-153 | El usuario puede quitar su foto (`clear_my_avatar`); se borra el objeto anterior y se muestran las iniciales. | Media |
| RF-154 | En el registro la foto es opcional. Como la confirmación de correo deja la cuenta sin sesión, la foto preparada queda solo en el dispositivo (máx. 7 días, ligada al correo) y se sube en la primera sesión activa. | Media |
| RF-155 | La foto se muestra en Inicio, Mi perfil, perfil público del trabajador, tarjetas de Explorar y reseñas con nombre. Nunca en reseñas anónimas. | Alta |
| RF-156 | Sin foto, foto no disponible o URL firmada denegada → iniciales sobre el color de marca. | Media |
| RF-157 | Las fotos de otras personas solo se leen mediante URL firmadas de una hora. | Media |
| RF-158 | La foto acompaña el nombre en búsquedas, perfiles, solicitudes, trabajos contratados, chat, favoritos, reseñas con nombre y reportes propios. Dentro de una conversación, cada mensaje de usuario muestra la foto o iniciales de su remitente; los mensajes del sistema no simulan una identidad. En contextos privados solo se devuelve la foto de la contraparte al participante autorizado; sin foto o sin acceso se muestran iniciales. | Alta |
| RNF-091 | Bucket privado con RLS de Storage: subir solo en la carpeta propia y con ruta válida; sin UPDATE (objetos inmutables); borrar solo objetos propios que no sean el avatar vigente; leer solo el propio, como admin, el avatar vigente de un trabajador públicamente elegible o el de un cliente con una reseña con nombre en un perfil público. | Alta |
| RNF-092 | Ninguna clave de servicio en el móvil; ninguna URL guardada en la base de datos; ningún avatar_path en reseñas anónimas (PostgreSQL y normalización móvil). | Alta |
| RNF-093 | Un cliente no se vuelve público por participar en un servicio. Su avatar solo puede firmarse para sí mismo, un administrador, una reseña pública con nombre o la contraparte de una solicitud existente. Las proyecciones contextuales no exponen el identificador del perfil ni datos de contacto. | Alta |

## Ampliación IMP-031 — Auditoría de acceso recordado y biometría (2026-11-21)

| ID | Requisito | Prioridad |
| --- | --- | --- |
| RF-171 | «Recordar acceso» controla dónde vive la sesión: activado, se persiste cifrada; desactivado, vive solo en memoria y cualquier copia persistida se borra. Desactivarlo (al iniciar sesión o con «Dejar de recordar este dispositivo» en Mi perfil) borra correo recordado, atajo biométrico, firma biométrica y sesión guardada. | Alta |
| RF-172 | Con biometría activa, la app se vuelve a bloquear al volver al primer plano tras ≥ 30 s en segundo plano. El estado «inactive» (diálogo biométrico del sistema) no cuenta, para evitar bucles. | Alta |
| RF-173 | La pantalla de desbloqueo pide la biometría automáticamente una sola vez por bloqueo; tras cancelar no vuelve a pedirla sola; tras bloqueo del sensor, biometría no disponible o 3 fallos solo ofrece la contraseña. | Alta |
| RF-174 | Sin hardware o sin biometría registrada, no se ofrece la opción. Si estaba activa y la biometría deja de estar registrada o cambia su firma (tipos y nivel), se desactiva y se exige la contraseña con un aviso. | Alta |
| RF-175 | Una sesión expirada o revocada lleva a Iniciar sesión con aviso, nunca al bloqueo biométrico. Tras desbloquear se vuelve a consultar el estado de la cuenta; una cuenta suspendida nunca queda detrás del bloqueo. | Alta |
| RF-176 | «Usar correo y contraseña» cierra la sesión local sin desactivar la biometría; la preferencia queda preseleccionada al iniciar sesión. | Media |
| RNF-097 | Valores del llavero que sobreviven a una reinstalación (iOS) se detectan con un marcador en AsyncStorage y se borran; un valor de sesión cifrado corrupto o sin clave se elimina y se trata como «sin sesión». | Alta |
| RNF-098 | La contraseña nunca se almacena; la biometría solo protege la apertura local de una sesión válida y no reemplaza RLS ni el estado de cuenta. | Alta |

## Ampliación IMP-032 — Registro por pasos y aceptación versionada (2026-11-21)

| ID | Requisito | Prioridad |
| --- | --- | --- |
| RF-177 | El registro sigue los pasos Bienvenida → Datos de acceso → Información personal → Foto de perfil → Seguridad y aceptación → Creando tu cuenta → Cuenta creada, con indicador «Paso n de 4». | Alta |
| RF-178 | «Continuar» valida solo el paso actual; «Atrás» (y el botón atrás de Android) vuelve al paso anterior conservando todos los valores. Desde «Creando tu cuenta» y «Cuenta creada» no se retrocede. | Alta |
| RF-179 | La bienvenida explica que toda cuenta comienza como cliente y que el perfil laboral se crea después desde Mi perfil; no hay selección de rol. | Alta |
| RF-180 | Términos y Política de privacidad están enlazados en la bienvenida y en «Seguridad y aceptación»; «Crear cuenta» exige marcar la aceptación. | Alta |
| RF-181 | Un solo envío aunque se toque varias veces; mientras se crea la cuenta se muestra «Creando tu cuenta». | Alta |
| RF-182 | Un correo ya registrado (usuario sin identidades) o un error del servidor devuelve al paso que puede corregirlo con un mensaje claro, sin perder datos. | Alta |
| RF-183 | «Cuenta creada» indica el correo de confirmación y continúa a la verificación. | Media |
| RF-184 | La aceptación se registra en el servidor (`legal_acceptances`) con la versión de cada documento y la hora del servidor, desde los metadatos del alta; `accept_current_legal_documents` permite aceptar versiones nuevas desde la app. | Alta |
| RNF-099 | Las aceptaciones son inmutables, sin acceso directo a tablas, con RPC `SECURITY DEFINER`, `search_path = ''`, `auth.uid()` y cuenta activa; solo se registran versiones conocidas en `legal_document_versions`. | Alta |
| RNF-100 | El alta nunca se bloquea por metadatos de aceptación ausentes o inválidos (clientes antiguos); simplemente no se registra aceptación. | Media |

## Ampliación IMP-045 — Persistencia atómica del acceso recordado (2026-11-24)

| ID | Requisito | Prioridad |
| --- | --- | --- |
| RF-185 | Después de un inicio de sesión correcto, la aplicación debe guardar las preferencias de «Recordar acceso» y biometría antes de dar por terminado el flujo, incluso si Supabase emite `SIGNED_IN` antes de resolver la solicitud de acceso. | Alta |
| RNF-101 | Si no se pueden guardar de forma segura las preferencias locales, la aplicación debe cerrar la sesión local y comunicar el error; nunca debe conservar una sesión con un estado de protección distinto al elegido por el usuario. La contraseña no se almacena. | Alta |

**Aceptación:** iniciar sesión con «Recordar acceso» y huella guarda el correo, las banderas y la sesión cifrada aunque el evento `SIGNED_IN` se adelante; al reabrir, la sesión queda detrás del bloqueo biométrico; una falla de SecureStore revierte la sesión local en lugar de continuar parcialmente.

## Ampliación IMP-058 — Recuperación y cambio de contraseña (2026-12-15)

| ID | Requisito | Prioridad |
| --- | --- | --- |
| RF-193 | Desde el inicio de sesión, una persona puede solicitar a Supabase Auth un enlace de recuperación para un correo válido. La respuesta visible es genérica y no confirma si la cuenta existe. | Alta |
| RF-194 | El enlace `contratame://reset-password` abre la aplicación, establece exclusivamente la sesión temporal de recuperación y permite guardar una contraseña de al menos 8 caracteres con confirmación idéntica. Al terminar se cierra la sesión local temporal y se exige iniciar sesión con la contraseña nueva. | Alta |
| RF-195 | Una cuenta con sesión activa puede cambiar su contraseña desde Mi perfil; el cambio usa Supabase Auth, no altera el perfil ni persiste la contraseña. | Alta |
| RNF-113 | La recuperación no enumera cuentas, no registra ni almacena contraseñas, no incorpora credenciales privilegiadas y mantiene la autenticación en Supabase. El URL de retorno debe estar autorizado en la configuración remota. | Alta |

## Ampliación IMP-065 — Endurecimiento de seguridad móvil (2026-12-22)

| ID | Requisito | Prioridad |
| --- | --- | --- |
| RNF-125 | Los callbacks de Auth aceptarán exclusivamente el esquema `contratame://` y las rutas registradas `verify-email` y `reset-password`; un origen, ruta o URL con credenciales no autorizado no podrá establecer una sesión. | Alta |
| RNF-126 | Android impedirá capturas, grabación y vista previa en Recientes mientras se muestren contraseñas, la base privada del trabajador, la creación de una solicitud con ubicación exacta o el detalle privado de una solicitud/contratación. La protección se retirará al abandonar esas pantallas. | Alta |

**Aceptación complementaria:** al volver al primer plano se reconsulta `account_status` incluso sin biometría; una cuenta suspendida o desactivada deja de montar contenido protegido. «Cerrar sesión» usa alcance local explícito, revoca el token push del dispositivo y elimina la sesión local sin prometer cierre multidispositivo. Los permisos de ubicación, fotos y notificaciones continúan solicitándose solo al usar la función correspondiente y una denegación conserva una alternativa funcional.
