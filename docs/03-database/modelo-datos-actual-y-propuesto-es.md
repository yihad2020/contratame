# Contrátame! - Modelo de datos actual y ampliaciones propuestas

**Fecha de revisión:** 2026-11-16  
**Base verificada:** migraciones `20260910010000` a `20261026010000`  
**Alcance:** modelo implementado, integridad, privacidad y propuesta de confianza/soporte  
**Estado:** descriptivo para el modelo actual; las ampliaciones están pendientes de aprobación

## 1. Propósito

Este documento presenta el modelo de datos de Contrátame! en español y con enfoque académico. El diagrama principal representa exclusivamente las tablas que existen en las migraciones. La sección de confianza, soporte y ayuda propone una evolución futura sin modificar todavía PostgreSQL, RLS, RPC ni la aplicación.

## 2. Convenciones

- Las claves primarias de negocio son `uuid`, salvo `audit_logs.id`, que es identidad `bigint`.
- Los importes usan `numeric(12,2)` y la moneda de negocio es BOB.
- Las fechas auditables usan `timestamptz`.
- Las ubicaciones exactas usan PostGIS `geography(Point,4326)`.
- Los estados se controlan mediante `text` y restricciones `CHECK`.
- `auth.users` pertenece a Supabase Auth y se representa como entidad externa.
- PK significa clave primaria; FK significa clave foránea; UQ significa restricción única.

## 3. Inventario implementado

El esquema implementado contiene 22 tablas públicas y la entidad externa `auth.users`.

| Dominio | Tablas implementadas | Responsabilidad |
|---|---|---|
| Identidad y acceso | `profiles`, `user_roles` | Perfil de aplicación, estado de cuenta y rol administrativo. |
| Oferta profesional | `worker_profiles`, `worker_locations`, `service_categories`, `worker_services`, `worker_availability`, `worker_portfolio_items`, `worker_approval_requests` | Onboarding, servicios, ubicación privada, disponibilidad, portafolio y aprobación. |
| Contratación | `service_requests`, `service_request_locations`, `quotes`, `bookings`, `booking_status_history` | Solicitud, cotización, contratación y trazabilidad de estados. |
| Comunicación | `conversations`, `messages`, `notifications` | Conversación asociada a solicitud, mensajes y avisos persistentes. |
| Confianza | `reviews`, `favorites`, `user_reports`, `worker_approval_requests`, `audit_logs` | Reputación, favoritos, denuncias, aprobación/verificación gratuita y auditoría. |
| Legado por retirar | `certification_memberships` | Implementación anterior de certificación pagada; contradice la regla vigente y no debe presentarse como monetización final. |

## 4. Relaciones principales

1. Un usuario de Supabase Auth posee exactamente un `profile`.
2. Un perfil puede tener cero o un `worker_profile`; ser cliente no exige ser trabajador.
3. Un trabajador posee servicios, disponibilidad, portafolio y solicitudes de aprobación gratuita.
4. Una solicitud de servicio pertenece a un cliente, un trabajador y un servicio específico del mismo trabajador.
5. Cada solicitud tiene exactamente una ubicación privada y una conversación.
6. Una solicitud puede tener varias revisiones de cotización, pero solo una cotización aceptada.
7. Una solicitud aceptada produce como máximo una contratación.
8. Una contratación conserva historial de estados y puede recibir como máximo una reseña.
9. Un reporte identifica denunciante, denunciado y opcionalmente la contratación que da contexto.
10. Los eventos administrativos relevantes se registran de forma append-only en `audit_logs`.

## 5. Reglas de integridad destacadas

### Identidad

- `profiles.id` es simultáneamente PK y FK a `auth.users.id`.
- `worker_profiles.profile_id` es único: no puede haber dos perfiles profesionales para una cuenta.
- `user_roles` usa PK compuesta `(profile_id, role)`.

### Perfil profesional

- Los estados vigentes son `draft`, `pending_approval`, `approved`, `rejected` y `suspended`.
- Solo un perfil `approved` y una cuenta `active` pueden ser públicos.
- `worker_locations.private_location` no debe exponerse en contratos públicos.
- Solo puede existir una solicitud de aprobación pendiente por trabajador.

### Solicitud y contratación

- La operación de creación deriva el cliente desde `auth.uid()`.
- `worker_service_id` debe pertenecer al mismo `worker_id` de la solicitud.
- `service_request_locations` separa la ubicación exacta del resto de la solicitud.
- `bookings.service_request_id` y `bookings.accepted_quote_id` son únicos.
- El historial conserva actor, estado anterior, estado nuevo, nota y timestamp.

### Reseñas y reputación

- Solo el cliente de una contratación `completed` puede crear su reseña.
- Existe como máximo una reseña por contratación.
- La calificación global está entre 1 y 5.
- Una reseña enviada es inmutable.
- La reputación pública deriva promedio y cantidad; no publica identidad del autor ni datos de la contratación.

### Reportes y moderación

- Un usuario no puede reportarse a sí mismo.
- Los motivos vigentes incluyen perfil engañoso, conducta inapropiada, acoso, fraude/estafa, conducta insegura, problema de servicio y otro.
- Los estados son `open`, `under_review`, `resolved` y `dismissed`.
- El usuario reportante no puede editar ni eliminar la denuncia.
- La moderación requiere administrador, fecha y notas de resolución cuando corresponde.
- Un reporte no aplica sanciones automáticas; cualquier consecuencia requiere una operación administrativa explícita.

## 6. Privacidad y seguridad del modelo

| Dato | Clasificación | Regla recomendada/implementada |
|---|---|---|
| Coordenada base del trabajador | Privado sensible | RLS y RPC; nunca lectura pública directa. |
| Ubicación exacta del trabajo | Privado sensible | Tabla 1:1 separada; acceso según participación y etapa. |
| Mensajes | Privado | Solo participantes de la conversación. |
| Denuncias y resolución | Privado sensible | Reportante y administradores mediante contratos controlados. |
| Reseña publicada | Público minimizado | Calificación, comentario y fecha sin identidad del cliente. |
| Auditoría | Administrativo | Append-only; sin escritura arbitraria de usuarios. |
| Rutas de Storage | Privado | Guardar rutas, no URLs firmadas persistentes. |

## 7. Evaluación del sistema actual de confianza

### Fortalezas actuales

- La reseña está respaldada por una contratación real completada.
- No existen reseñas duplicadas para una misma contratación.
- La reputación es derivada, por lo que no se desincroniza una columna de promedio almacenada.
- Los reportes admiten contexto de perfil o contratación.
- `fraud_or_scam` y `unsafe_behavior` ya son motivos formales.
- La moderación deja evidencia en auditoría.

### Brechas frente a un sistema muy completo

- La reseña solo tiene calificación global y comentario; no hay dimensiones de calidad.
- El trabajador no puede responder públicamente a una reseña.
- Los reportes no admiten archivos de evidencia.
- No existe un caso de soporte con conversación, prioridad, asignación y seguimiento.
- No existe un centro de ayuda/FAQ administrable.
- No existe un flujo especializado de orientación antifraude que conecte ayuda, reporte y soporte.
- No hay una política documentada de disputa, apelación, SLA, retención de evidencia o sanción.

## 8. Ampliación propuesta - no implementada

La propuesta conserva `reviews` y `user_reports` y agrega entidades especializadas. Ninguna debe convertirse en migración hasta aprobar requisitos, privacidad y criterios de aceptación.

| Entidad propuesta | Propósito | Relaciones sugeridas |
|---|---|---|
| `rating_dimensions` | Catálogo administrable de criterios de calificación. | 1:N con `review_dimension_scores`. |
| `review_dimension_scores` | Puntuación 1-5 por dimensión dentro de una reseña. | N:1 con `reviews` y `rating_dimensions`. |
| `review_responses` | Respuesta pública única del trabajador con moderación. | 0..1 por `reviews`; autor en `profiles`. |
| `report_evidence` | Archivos privados que respaldan una denuncia. | N:1 con `user_reports`; ruta en Storage. |
| ~~`support_cases`~~ | **Superada por `support_tickets` (IMP-030, MOD-14).** Caso de ayuda, estafa, seguridad, disputa o cuenta. | N:1 con `profiles`; FK opcional a `bookings` y `user_reports`. |
| ~~`support_case_messages`~~ | **Superada por `support_ticket_messages` (IMP-030).** Conversación privada usuario-soporte. | N:1 con `support_cases`; autor en `profiles` cuando aplique. |
| ~~`support_case_attachments`~~ | **Superada sin reemplazo (IMP-030 no incluye adjuntos).** Evidencia o adjuntos privados del caso. | N:1 con `support_cases` o mensaje. |
| `help_categories` | Clasificación del centro de ayuda. IMP-030 usa contenido estático versionado en la app; sigue como propuesta. | 1:N con `help_articles`. |
| `help_articles` | FAQ, guía, prevención de estafas o procedimiento. | N:1 con categoría; publicación versionada. |

### Premium — segunda versión

La monetización aprobada no corresponde al pago de los trabajos ni a la verificación profesional. En la segunda versión, un profesional aprobado podrá contratar opcionalmente Premium por Bs 50 mensuales. La suscripción no cambiará aprobación, verificación, reputación, reseñas ni decisiones de moderación.

| Entidad propuesta | Propósito | Relaciones sugeridas |
|---|---|---|
| `premium_plans` | Catálogo versionado de planes y precio mensual. | 1:N con `premium_subscriptions`. |
| `premium_subscriptions` | Derecho Premium de un profesional aprobado y su vigencia. | N:1 con `worker_profiles` y `premium_plans`. |
| `premium_billing_events` | Eventos idempotentes de compra, renovación, cancelación, gracia, vencimiento o revocación. | N:1 con `premium_subscriptions`. |

Estas entidades son propuestas para la versión 2 y no deben migrarse hasta definir beneficios, proveedor, cancelación, conciliación y criterios de aceptación. Los pagos entre cliente y profesional permanecen fuera de la plataforma y no generan comisiones para Contrátame!.

### Flujo antifraude recomendado

```text
Usuario detecta una señal de riesgo
  -> consulta guía/FAQ antifraude
  -> crea reporte con contexto y evidencia
  -> opcionalmente abre caso de soporte vinculado
  -> soporte clasifica, prioriza y responde
  -> administración resuelve el reporte
  -> toda acción sensible genera auditoría
```

### Reglas que requieren decisión antes de implementar

1. Dimensiones exactas de calificación y si son obligatorias.
2. Cómo se calcula la calificación global respecto de las dimensiones.
3. Si una reseña puede ocultarse, apelarse o moderarse sin borrarse.
4. Tipos y tamaños permitidos de evidencia.
5. Tiempo de retención de reportes, mensajes y archivos.
6. Prioridades y SLA de soporte.
7. Quién puede asignarse casos y qué roles de soporte existirán.
8. Consecuencias posibles de una resolución y proceso de apelación.
9. Situaciones que requieren derivación a autoridades o servicios de emergencia.
10. Política de anonimato, confidencialidad y visibilidad del estado para cada parte.

## 9. Orden de implementación recomendado

1. Aprobar requisitos del centro de ayuda y publicar contenido estático versionado.
2. Agregar evidencia privada a reportes con Storage y RLS.
3. Implementar casos de soporte y mensajes privados.
4. Conectar reporte, contratación y caso de soporte sin duplicar datos sensibles.
5. Ampliar reseñas con dimensiones solo después de definir el cálculo reputacional.
6. Agregar respuesta del trabajador y moderación preservando el historial.
7. Medir volumen y tiempos antes de automatizar priorización o riesgo.
8. Retirar o migrar el módulo legado `certification_memberships` antes de presentar Premium como funcionalidad disponible.
9. Implementar Premium únicamente después de aprobar sus requisitos y el flujo de facturación de la versión 2.

## 10. Artefactos asociados

- `diagrama-clases-actual-es.mmd`: diagrama de clases del esquema implementado.
- `diagrama-confianza-soporte-propuesto-es.mmd`: ampliación conceptual no implementada.
- `diagrama-premium-v2-propuesto-es.mmd`: monetización futura separada de la verificación gratuita.
- `output/pdf/modelado-datos-contratame-es.pdf`: versión diagramada para revisión e impresión.

