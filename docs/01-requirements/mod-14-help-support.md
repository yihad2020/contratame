# MOD-14 — Requisitos de Ayuda, Soporte y Documentos Legales

- **Estado:** IMPLEMENTED / DB VALIDATION PASSED
- **Trazabilidad:** `RF-158..RF-171`, `RNF-093..RNF-096` → `MOD-14` → `TEST-620..TEST-661` → `IMP-030`, `IMP-039`, `IMP-050`

## Alcance aprobado

Centro de ayuda dentro de la app, consultas privadas de soporte (`support_tickets` + `support_ticket_messages`) con cola administrativa mínima, y borradores de Términos y Política de privacidad legibles sin sesión. Reemplaza la propuesta documental `support_cases` / `support_case_messages` / `support_case_attachments` (sin adjuntos en esta versión). No es asesoría legal.

## Requisitos funcionales

### RF-158 — Centro de ayuda
Desde Mi perfil → «Ayuda y soporte» se accede a: preguntas frecuentes, seguridad y estafas, cómo funcionan solicitudes/cotizaciones/reservas/reseñas/reportes, verificación, avisos y deslindes, emergencias, hablar con soporte, reportar un problema, mis consultas, términos y privacidad. **CA:** cada sección queda a dos toques o menos.

### RF-159 — Emergencias
La sección indica que la app no es un servicio de emergencias y pide contactar a las autoridades. Solo muestra números verificados en una fuente oficial boliviana (Policía Boliviana: 110; Bomberos: 119). **CA:** no se muestran números no verificados (ambulancias, VDDUC).

### RF-160 — Crear consulta
Una cuenta activa y confirmada crea una consulta con categoría, asunto (5–120) y descripción (20–2000). La identidad es `auth.uid()`. **CA:** el formulario valida antes de enviar y no permite doble envío.

### RF-161 — Categorías cerradas
Categorías: cuenta y acceso, seguridad o posible estafa, trabajador o servicio, solicitud/reserva, reseña, problema técnico, privacidad, otro. **CA:** PostgreSQL rechaza cualquier otro valor.

### RF-162 — Contexto relacionado
Opcionalmente se vincula una solicitud, reserva, conversación, perfil laboral o reseña en la que el usuario participa. **CA:** pares incompletos o ajenos se rechazan con `42501`.

### RF-163 — Anti-duplicado y límite
No se permite otra consulta abierta de la misma categoría y el mismo contexto (`23505`); máximo 5 consultas nuevas en 24 h (`54000`). **CA:** mensajes amigables en la app.

### RF-164 — Mis consultas
El usuario lista sus consultas con paginación, ve el detalle con mensajes, responde y cierra. Responder en `waiting_user` o `resolved` vuelve la consulta a `in_review`. **CA:** nadie ve consultas ajenas; cargar una página adicional no duplica consultas ni oculta las ya cargadas si la red falla.

### RF-165 — Ciclo de vida en PostgreSQL
`open → in_review | waiting_user | resolved | closed`; `in_review → waiting_user | resolved | closed`; `waiting_user → in_review | resolved | closed`; `resolved → in_review | closed`; `closed` es terminal. Asunto, descripción, categoría y dueño son inmutables. **CA:** un trigger rechaza transiciones inválidas.

### RF-166 — Cola administrativa
El panel `/support` lista consultas con filtros de estado y categoría, «Seguridad o posible estafa» primero; el detalle muestra datos del solicitante, conversación y permite cambiar estado y responder. **CA:** `waiting_user` y `resolved` exigen mensaje.

### RF-167 — Notificación al usuario
Cada actualización administrativa crea la notificación `support_ticket_updated` con destino seguro `support_ticket`. **CA:** la app abre `/(app)/support/[ticketId]`.

### RF-168 — Configuración legal tipada
La identificación del piloto académico, su ámbito territorial, canal de soporte, edad mínima, reglas de conservación y fechas de vigencia viven en `apps/mobile/src/modules/legal/legal-config.ts`. Cuando un dato comercial no corresponde a esta etapa se indica expresamente, sin simular razón social, NIT, domicilio comercial, teléfono ni aprobación jurídica. **CA:** no hay valores visibles «Pendiente de definir»; ambos documentos siguen marcados como borradores hasta revisión jurídica externa.

### RF-169 — Términos y privacidad públicos
`/legal/terms` y `/legal/privacy` se leen sin sesión, muestran versión y vigencia, y están enlazados desde Iniciar sesión y Crear cuenta. **CA:** la versión coincide con la que se registra al aceptar (fase 7).

### RF-170 — Contenido de privacidad
La política cubre: responsable, datos tratados, finalidades, consentimiento, con quién se comparten, datos públicos, retención, derechos (acceso, rectificación, actualización, cancelación, oposición, revocación), seguridad, menores y cambios. **CA:** las afirmaciones coinciden con el comportamiento real del sistema (p. ej., la dirección exacta solo se comparte con el trabajador una vez existe la reserva).

### RF-171 — Acceso contextual al centro de ayuda
Las pantallas autenticadas que incluyen la navegación principal muestran un acceso flotante compacto con la mascota y el mensaje «¿Necesitas ayuda?». **CA:** se muestra únicamente la ilustración transparente, sin contenedor de fondo; se ubica por encima de la barra inferior sin reemplazar ni cubrir sus cinco destinos, respeta el área segura, reserva espacio para no ocultar la última acción del contenido, tiene etiqueta accesible y abre `/(app)/help`; no se presenta como agente de IA.

### Ampliación de RF-184 — Reaceptación de versiones nuevas
Al iniciar una sesión, la aplicación consulta las versiones vigentes en el servidor. Si Términos o Privacidad no fueron aceptados, las funciones autenticadas permanecen bloqueadas y se muestran los enlaces de lectura y una aceptación explícita. **CA:** la aceptación se registra por RPC con hora del servidor; una falla de red no concede acceso y permite reintentar; las versiones ya aceptadas no vuelven a interrumpir al usuario.

## Requisitos no funcionales

### RNF-093 — Seguridad de datos
Tablas con RLS y sin privilegios directos; todo acceso vía RPC `SECURITY DEFINER` con `search_path = ''`, `auth.uid()` y verificación de cuenta activa. Las RPC administrativas exigen `private.is_current_user_admin()` (`user_roles`). El panel usa la sesión del administrador; no usa service-role.

### RNF-094 — Errores seguros
Los errores de base de datos se traducen a mensajes en español sin detalles internos.

### RNF-095 — Lenguaje
Nunca «profesional» ni «empleado» en textos visibles; se usa trabajador, perfil laboral y cliente.

### RNF-096 — Fuentes y deslindes
Las referencias normativas se documentan en `docs/09-legal/fuentes-oficiales-bolivia.md` con URL y fecha de acceso. Un anteproyecto no se presenta como ley. Los documentos son borradores hasta revisión legal.
