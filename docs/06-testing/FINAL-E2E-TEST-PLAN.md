# Contrátame! — Plan E2E final

**Alcance:** flujo integrado `MOD-01..MOD-13` bajo congelamiento funcional
**Implementación:** `IMP-016`, `IMP-051`
**Estado:** recorrido integrado local automatizado; ejecución Android física parcial iniciada el 4-dic-2026

## 1. Objetivo y criterio de salida

Este plan prueba el recorrido productivo vigente sin agregar funcionalidades: registro, onboarding, aprobación/verificación gratuita, marketplace, solicitud, cotización, booking, reseña, chat, notificaciones, favoritos y reportes. El módulo histórico de certificación pagada queda fuera del criterio final conforme a `ADR-001`. El cierre automatizado exige reset reproducible, pgTAP, lint de esquema, regresión mobile/admin, builds y dry-run. El bloque Android solo puede marcarse aprobado con evidencia de un dispositivo físico y tres cuentas reales de desarrollo.

No forman parte del cierre: pagos/reembolsos ni sanciones automáticas. Push y las excepciones de contratación se validan en sus planes MOD-11 y MOD-17.

## 2. Preparación manual

- Dispositivo Android físico compatible con Expo SDK 57 y red estable.
- Proyecto Supabase de desarrollo; nunca producción.
- Cuenta A: cliente confirmado y `active`.
- Cuenta B: trabajador confirmado y `active`, inicialmente sin perfil profesional.
- Cuenta C: administrador confirmado, `active` y con rol persistido `admin`.
- Limpiar sesiones anteriores antes del caso 1 y registrar fecha, build, dispositivo y evidencias sin tokens, correos completos, teléfonos, direcciones ni coordenadas exactas.
- Para pruebas de reconexión, alternar red solo después de confirmar el estado persistido en servidor.

## 3. Recorrido positivo Android

Los estados reflejan únicamente evidencia observada en el dispositivo físico. `Parcial` significa que se validó el comportamiento indicado, pero no dentro del recorrido secuencial completo A/B/C.

| Paso | Acción | Resultado esperado | Estado |
|---:|---|---|---|
| 1 | Registrar una nueva cuenta cliente A. | Auth crea identidad y perfil 1:1; antes de confirmar no entra a rutas protegidas. | **PASS** |
| 2 | Registrar la cuenta B e iniciar “ofrecer servicios”. | Cuenta conserva capacidad de cliente y crea un único worker `draft`. | **PASS** |
| 3 | Completar onboarding de B. | Datos válidos se guardan; envío crea snapshot y estado `pending_approval`. | **PASS** |
| 4 | C inicia sesión en admin y aprueba B. | Solo C decide; solicitud, worker y auditoría cambian atómicamente. | **PASS** tras rechazo, corrección, reenvío y aprobación; historial de dos envíos visible. |
| 5 | A abre marketplace. | B aparece elegible, sin ubicación/contacto privado. | Parcial: marketplace y mapa aprobados con trabajadores ya elegibles; B espera aprobación. |
| 6 | A abre el perfil público de B. | Solo contrato público, reputación y portafolio autorizado. | Parcial: contrato público aprobado con trabajador ya elegible; B espera aprobación. |
| 7 | A agrega B a favoritos. | Operación idempotente y estado visible. | **PASS** con trabajador elegible: alta, lista y eliminación verificadas. |
| 8 | A crea una solicitud directa. | Solicitud y ubicación privada se crean atómicamente para A/B. | **PASS** con trabajador elegible; estado inicial `Pendiente` y dirección exacta privada verificadas. |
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
| 23 | A reporta el perfil público de B. | Reporte privado `open`; duplicado equivalente bloqueado. | Parcial: creación privada `Abierto` y listado aprobados; duplicado aún pendiente. |
| 24 | A crea reporte con contexto booking. | Solo participante usa su booking y el contexto queda privado. | Pendiente |
| 25 | C revisa y resuelve/descarta un reporte. | Transición permitida, actor servidor y auditoría atómica. | Pendiente |
| 26 | B completa y envía su perfil laboral. | La solicitud de aprobación/verificación no exige pago. | **PASS**; envío y reenvío sin pago verificados. |
| 27 | C aprueba el perfil laboral. | El worker queda aprobado y verificado gratuitamente. | **PASS**; modo trabajador y estado aprobado visibles. |
| 28 | A vuelve al marketplace/perfil. | El perfil aparece solo mientras worker y cuenta sean elegibles. | Pendiente |
| 29 | Reiniciar la app como A. | Sesión se restaura de forma segura y favorito persiste. | Parcial: sesión recordada restaurada tras cierre forzado; persistencia del favorito en ese mismo reinicio no se midió. |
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

| Control | Resultado 2026-11-29 |
|---|---|
| Reset Supabase local | PASS; 24 migraciones reconstruidas en el cierre de fase 4. |
| pgTAP completo | PASS; 23 archivos / 1.063 aserciones. |
| Recorrido transversal | PASS; 21 aserciones enlazan aprobación administrativa, marketplace, solicitud, privacidad de ubicación, cotización, booking, cierre, reseña, reputación y notificaciones. |
| Autorización negativa transversal | PASS; un cliente no aprueba perfiles, una cuenta ajena no lee el booking ni confirma su cierre y una reseña duplicada se rechaza. |
| Mobile | PASS: TypeScript, ESLint, 60 suites/401 Jest, Expo Doctor 21/21 y export Android JS sin emulador, conforme a `IMP-050`. |
| Admin | PASS: TypeScript, ESLint, 4 archivos/13 Vitest y build Next.js de producción, conforme a `IMP-050`. |
| Esquema y repositorio | PASS: lint de esquemas sin errores y `git diff --check` aprobado en el cierre de fase 4. |
| Android físico | **NO EJECUTADO / DIFERIDO**. Ningún paso de las secciones 3–4 se marca PASS. |

El recorrido `final_cross_module_journey.test.sql` utiliza identidades `.invalid`, UUID reservados y una transacción revertida al terminar. Solo se ejecuta contra la pila Supabase local; no crea cuentas ni datos en el proyecto remoto. Esta evidencia reduce el riesgo de integración entre módulos, pero no sustituye los casos de interfaz, red, biometría, permisos o ciclo de vida Android de las secciones 3–4.

## 6. Trazabilidad

Los casos recorren los requisitos aprobados a través de los módulos vigentes. Las correcciones transversales y la evidencia histórica se registran en `IMP-016`; el recorrido automatizado integrado se registra en `IMP-051`. No se crean requisitos funcionales ni reglas de negocio nuevas.
