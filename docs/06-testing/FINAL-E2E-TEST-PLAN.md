# Contrátame! — Plan E2E final

**Alcance:** flujo integrado `MOD-01..MOD-13` bajo congelamiento funcional
**Implementación:** `IMP-016`
**Estado:** validación automatizada ejecutada; Android físico pendiente de ejecución manual

## 1. Objetivo y criterio de salida

Este plan prueba el recorrido productivo vigente sin agregar funcionalidades: registro, onboarding, aprobación/verificación gratuita, marketplace, solicitud, cotización, booking, reseña, chat, notificaciones, favoritos y reportes. El módulo histórico de certificación pagada queda fuera del criterio final conforme a `ADR-001`. El cierre automatizado exige reset reproducible, pgTAP, lint de esquema, regresión mobile/admin, builds y dry-run. El bloque Android solo puede marcarse aprobado con evidencia de un dispositivo físico y tres cuentas reales de desarrollo.

No forman parte del cierre: push, pagos/reembolsos, documentos, nuevas cancelaciones, nuevos targets de reporte ni rediseño visual.

## 2. Preparación manual

- Dispositivo Android físico compatible con Expo SDK 57 y red estable.
- Proyecto Supabase de desarrollo; nunca producción.
- Cuenta A: cliente confirmado y `active`.
- Cuenta B: trabajador confirmado y `active`, inicialmente sin perfil profesional.
- Cuenta C: administrador confirmado, `active` y con rol persistido `admin`.
- Limpiar sesiones anteriores antes del caso 1 y registrar fecha, build, dispositivo y evidencias sin tokens, correos completos, teléfonos, direcciones ni coordenadas exactas.
- Para pruebas de reconexión, alternar red solo después de confirmar el estado persistido en servidor.

## 3. Recorrido positivo Android

Todos los casos siguientes están **PENDIENTES / NO EJECUTADOS** hasta confirmación manual explícita.

| Paso | Acción | Resultado esperado | Estado |
|---:|---|---|---|
| 1 | Registrar una nueva cuenta cliente A. | Auth crea identidad y perfil 1:1; antes de confirmar no entra a rutas protegidas. | Pendiente |
| 2 | Registrar la cuenta B e iniciar “ofrecer servicios”. | Cuenta conserva capacidad de cliente y crea un único worker `draft`. | Pendiente |
| 3 | Completar onboarding de B. | Datos válidos se guardan; envío crea snapshot y estado `pending_approval`. | Pendiente |
| 4 | C inicia sesión en admin y aprueba B. | Solo C decide; solicitud, worker y auditoría cambian atómicamente. | Pendiente |
| 5 | A abre marketplace. | B aparece elegible, sin ubicación/contacto privado. | Pendiente |
| 6 | A abre el perfil público de B. | Solo contrato público, reputación y portafolio autorizado. | Pendiente |
| 7 | A agrega B a favoritos. | Operación idempotente y estado visible. | Pendiente |
| 8 | A crea una solicitud directa. | Solicitud y ubicación privada se crean atómicamente para A/B. | Pendiente |
| 9 | B abre su lista/detalle de solicitudes. | Recibe solo la solicitud dirigida y su contexto autorizado. | Pendiente |
| 10 | B crea cotización revisión 1. | Revisión 1 queda histórica y vigente. | Pendiente |
| 11 | B crea revisión 2. | Revisión 1 queda superseded y revisión 2 pending. | Pendiente |
| 12 | A acepta revisión 2 y confirma fecha/hora final. | Backend interpreta `America/La_Paz`; acepta solo la vigente. | Pendiente |
| 13 | Verificar booking. | Aceptación, solicitud y booking `scheduled` son una transacción. | Pendiente |
| 14 | B inicia booking. | Solo worker asignado transiciona a `in_progress`; historial se agrega. | Pendiente |
| 15 | A abre notificaciones. | Evento de inicio aparece sin cuerpo de chat ni datos privados. | Pendiente |
| 16 | B solicita finalización. | Booking pasa a `completion_pending` una sola vez. | Pendiente |
| 17 | A confirma finalización. | Booking pasa a `completed`; conversación se cierra según regla existente. | Pendiente |
| 18 | A envía reseña. | Una reseña del cliente, solo para booking completado e inmutable. | Pendiente |
| 19 | Abrir perfil público de B. | Promedio/conteo reflejan la reseña sin datos privados. | Pendiente |
| 20 | A y B intercambian mensajes en tiempo real antes del cierre o usando un booking activo preparado. | Solo participantes ven mensajes; texto normalizado 1–2.000 caracteres. | Pendiente |
| 21 | Cortar/restaurar red durante chat. | Re-suscripción limpia, reconciliación canónica y sin duplicados. | Pendiente |
| 22 | Abrir/marcar una notificación. | Lectura idempotente y contador reconciliado. | Pendiente |
| 23 | A reporta el perfil público de B. | Reporte privado `open`; duplicado equivalente bloqueado. | Pendiente |
| 24 | A crea reporte con contexto booking. | Solo participante usa su booking y el contexto queda privado. | Pendiente |
| 25 | C revisa y resuelve/descarta un reporte. | Transición permitida, actor servidor y auditoría atómica. | Pendiente |
| 26 | B completa y envía su perfil profesional. | La solicitud de aprobación/verificación no exige pago. | Pendiente |
| 27 | C aprueba el perfil profesional. | El worker queda aprobado y verificado gratuitamente. | Pendiente |
| 28 | A vuelve al marketplace/perfil. | El perfil aparece solo mientras worker y cuenta sean elegibles. | Pendiente |
| 29 | Reiniciar la app como A. | Sesión se restaura de forma segura y favorito persiste. | Pendiente |
| 30 | Logout A, login B. | No queda perfil, email, notificación, favorito, reporte, solicitud ni chat de A en pantalla. | Pendiente |

## 4. Casos negativos Android

| Caso | Acción | Resultado esperado | Estado |
|---|---|---|---|
| N1 | Usuario no relacionado abre URL/ID de solicitud privada. | Sin fila/detalle; mensaje cerrado sin filtrar existencia o ubicación. | Pendiente |
| N2 | Usuario no relacionado abre conversación ajena. | Sin conversación ni mensajes; no recibe eventos realtime. | Pendiente |
| N3 | No-admin invoca ruta/action/RPC de moderación. | Backend rechaza aunque se fabrique la petición. | Pendiente |
| N4 | A reintenta reseñar el mismo booking. | Unicidad/RPC bloquea duplicado; reseña original intacta. | Pendiente |
| N5 | B reintenta enviar una aprobación pendiente. | No crea duplicado. | Pendiente |
| N6 | Actor incorrecto o estado stale intenta transición de booking. | Rechazo sin historial/timestamps parciales. | Pendiente |
| N7 | A repite mismo reporte/contexto/motivo. | Restricción idempotente bloquea duplicado. | Pendiente |
| N8 | Participante intenta enviar en chat cerrado. | Lectura histórica permitida; envío rechazado en PostgreSQL y UI. | Pendiente |

## 5. Evidencia automatizada final

| Control | Resultado 2026-10-26 |
|---|---|
| Reset Supabase local | PASS; aplicó MOD-01..MOD-13 y `20261026010000_final_hardening.sql`. |
| pgTAP | PASS; 14 archivos / 906 aserciones. |
| Mobile | PASS: TypeScript, ESLint, 18 suites/180 Jest, Expo Doctor 21/21, dependencias alineadas y export web. |
| Admin | PASS: TypeScript, ESLint, 3 archivos/10 Vitest y build Next.js de producción. |
| Esquema/dry-run/diff | PASS: lint sin errores; dry-run listó solo hardening y no desplegó; `git diff --check` PASS. |
| Android físico | **NO EJECUTADO / DIFERIDO**. Ningún paso de las secciones 3–4 se marca PASS. |

## 6. Trazabilidad

Los casos recorren los requisitos aprobados `RF-001..RF-135` y `RNF-001..RNF-086` a través de `MOD-01..MOD-13`. Las correcciones transversales, la migración de hardening y la evidencia se registran en `IMP-016`; no se crean requisitos funcionales ni reglas de negocio nuevas.
