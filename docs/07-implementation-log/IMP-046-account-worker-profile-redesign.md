# IMP-046 — Rediseño de creación de cuenta, perfil laboral y estado de revisión

Fecha: 2026-11-27  
Módulos: `MOD-01`, `MOD-02`  
Alcance: solo interfaz, retroalimentación y accesibilidad. No cambia lógica de negocio, validaciones, rutas, servicios, RPC, RLS ni migraciones.

## Reglas que se mantienen

- Toda cuenta nueva comienza como cliente; no hay selección de rol.
- Crear y enviar el perfil laboral es gratuito. La verificación es gratuita y solo la otorga la aprobación administrativa.
- Estados: `draft → pending_approval → approved`; `pending_approval → rejected → edición → pending_approval`.
- No se agregan pagos, planes, carga de documentos, verificaciones de antecedentes, videollamadas, campos ni RPC nuevos.
- El texto visible usa «trabajador», «perfil laboral» e «información laboral».
- Inicio de sesión, «Recordar acceso» y biometría no se modifican.

## Sistema reutilizable de diálogos y estados (`src/components/ui`)

- `ConfirmationDialog`: modal con tonos (`info`, `success`, `warning`, `danger`), cierre «Cerrar», estado ocupado que bloquea el cierre y acción principal roja en tono `danger`.
- `ProcessDialog`: diálogo compacto, sin cierre, para operaciones cortas que no deben interrumpirse; visible solo mientras la operación real corre.
- `StatusBottomSheet`: hoja inferior para confirmar resultados (por ejemplo «Perfil enviado a revisión»), con área segura inferior.
- `InlineFeedbackBanner`: mensajes en línea con lista de puntos y acción opcional (por ejemplo «Reintentar»). Solo `danger`/`warning` se anuncian como alerta.
- `ProcessStateScreen`: pantalla completa de proceso («Enviando tu perfil»).
- `StepProgress`: progreso por puntos numerados o segmentos, con `accessibilityRole="progressbar"` y valor accesible.
- `StepTransition` + `useReducedMotion`: transición entre pasos de 200 ms (dentro de 180–240 ms), desactivada cuando el sistema pide reducir movimiento.

## Creación de cuenta (MOD-01)

- `SignUpWizard`: bienvenida con ubicación, mascota (único uso del oso), nota «Todas las cuentas comienzan como cliente» y enlaces legales; encabezado con «Volver al paso anterior» y progreso «Paso X de 4»; botón principal al pie; foto marcada como «Opcional»; aceptación con consejos de seguridad y error junto a la casilla; «Cuenta creada» muestra el correo destino. La lógica, validaciones y llamadas son las mismas; solo se agregan estados de presentación (`failureKind`, dirección de transición).
- `auth-feedback.ts`: `classifyAuthFailure()` distingue red, límite de intentos, enlace vencido y error desconocido. «Reintentar» solo aparece en fallas de red.
- `SignUpAvatarPicker`: si el permiso de fotos fue negado, muestra «Permitir acceso a tus fotos» con «Ahora no» y «Intentar de nuevo»/«Abrir ajustes».
- `verify-email.tsx`: correo destino, estado «Pendiente de confirmación», tres instrucciones, mensajes en línea para reenvío, correo no confirmado y fallas; «Usar otro correo» pide confirmación y cierra la sesión.
- `account-error.tsx`: título y explicación según el caso, bloque «Qué hacer ahora», detalle técnico, «Reintentar» y «Cerrar sesión».

## Perfil laboral (MOD-02)

- `onboarding-steps.ts`: títulos y propósito de los 6 pasos y etiqueta «Perfil laboral · Paso X de 6».
- `OnboardingScaffold`: progreso por segmentos; «Guardar y salir» en pasos que guardan bajo demanda (información laboral y zona) y «Salir» en los que guardan cada elemento al agregarlo; diálogo «¿Descartar cambios?» al volver o salir con cambios sin guardar (incluye el botón atrás de Android).
- Pasos: resumen de errores de validación, «Reintentar» en fallas de conexión de guardados idempotentes, diálogos de eliminación en lugar de `Alert.alert`, aviso «Tu dirección exacta es privada» en la zona de trabajo.
- `ReviewStep`: «Revisa antes de enviar» con enlaces «Editar …» por sección, aviso de secciones faltantes, aviso «La verificación es gratuita», confirmación «¿Enviar a revisión?» y pantalla de proceso durante el envío.
- `WorkerStatusScreen`: textos por estado (`workerStatusCopy`), línea de tiempo `ReviewTimeline` (Enviado → En revisión → Decisión), motivo real de rechazo con «Corregir y reenviar» y hoja «Perfil enviado a revisión» al llegar desde el envío (`?sent=1`). «Te avisaremos en Notificaciones» se apoya en el disparador existente de IMP-026.
- `worker-errors.ts`: se agrega `isWorkerConnectionFailure()`.

## Decisiones

- No se agregó «Ver perfil público» en el estado aprobado ni una pantalla de resumen de pasos, para no cambiar navegación.
- En los pasos del perfil laboral cada paso es su propia ruta; la transición la da la pila nativa. `StepTransition` se usa dentro del asistente de registro.
- Se retiraron textos que podían leerse como afirmaciones no verificadas.

## Validación

Ver el resultado en la sección de pruebas del informe de entrega y en `docs/06-testing/MOD-02-test-plan.md` (actualización IMP-046).

- Pruebas nuevas: `DialogSystem.test.tsx`, `auth-feedback.test.ts`, `verify-email-screen.test.tsx` (incluye `account-error`), `onboarding-redesign.test.tsx`; ampliación de `SignUpWizard.test.tsx`.
- Revisión de diseño en Expo Web (Chrome sin interfaz) a 360×800 y 390×844 del asistente de registro: sin desbordamiento horizontal, textos largos sin recortes y datos conservados al volver.

## Limitación de validación

No se validó en un dispositivo Android físico. Quedan pendientes: teclado abierto, áreas seguras, botón atrás y conservación de datos, diálogo de permiso de fotos, comportamiento de `Modal`, reducir movimiento y anchos 360/390 en dispositivo. Expo Web no reproduce el teclado, el permiso nativo ni el botón atrás de Android.
