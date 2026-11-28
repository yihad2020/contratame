# Contrátame! — Plan final de seguridad, privacidad y concurrencia

**Alcance:** esquema/RPC, móvil, realtime, Storage y panel admin de `MOD-01..MOD-13`
**Implementación:** `IMP-016`
**Estado:** auditoría y validación automatizada completas; pruebas manuales Android/Supabase vinculado diferidas

## 1. Método

La revisión combina inspección de las 14 migraciones previas y la migración de hardening, catálogo PostgreSQL, pgTAP negativo, código cliente, pruebas unitarias y builds. La seguridad se evalúa en PostgreSQL: ocultar controles de UI no cuenta como autorización.

Leyenda de la matriz: `P` permitido bajo precondiciones documentadas; `R` solo lectura/contrato seguro; `A` admin; `—` denegado. Todos los permisos autenticados exigen correo confirmado y cuenta `active`, salvo el RPC mínimo que permite conocer el propio estado bloqueado.

## 2. Matriz de actores

| Área | Cliente | Worker propietario/asignado | Admin | Autenticado no relacionado | Anónimo |
|---|---:|---:|---:|---:|---:|
| Onboarding worker | P como dueño del worker que crea | P | R de revisión | — | — |
| Aprobación worker | — | R de estado/motivo mínimo | A | — | — |
| Marketplace/perfil público | R | R | R | R | — |
| Solicitud | P como customer/participante | R si destinatario | — | — | — |
| Cotización | R/acepta vigente propia | P/revisa propia | — | — | — |
| Booking | P confirma finalización | P inicia/solicita finalización | — | — | — |
| Reseña | P una vez tras completed | R reputación pública | — | — | — |
| Chat | P si participante | P si participante | — | — | — |
| Notificación | P solo propias | P solo propias | P solo propias | P solo propias | — |
| Favorito | P solo propios | P como usuario normal | P como usuario normal | P solo propios | — |
| Reporte | P crea/lista propios | P crea/lista propios | A modera | P solo propios | — |
| Certificación | R pública | P si worker approved | A modera | R pública | — |

## 3. Auditoría de tablas/RLS

Las 22 tablas propias materializadas tienen RLS habilitada: `profiles`, `user_roles`, `worker_profiles`, `worker_locations`, `service_categories`, `worker_services`, `worker_availability`, `worker_portfolio_items`, `worker_approval_requests`, `audit_logs`, `service_requests`, `service_request_locations`, `quotes`, `bookings`, `booking_status_history`, `reviews`, `conversations`, `messages`, `notifications`, `favorites`, `user_reports` y `certification_memberships`. `payment_transactions` y `device_push_tokens` siguen deliberadamente no materializadas por alcance.

- `anon` no tiene privilegios sobre tablas propias ni RPC protegidas.
- No hay políticas sensibles con `USING (true)` o `WITH CHECK (true)`.
- Transacciones, historial, roles, reportes, certificaciones y auditoría carecen de DML cliente amplio.
- Mutación directa de onboarding se limita a columnas/tablas propias, estado editable y triggers de integridad.
- `service_request_locations` solo es visible al customer dueño y al worker asignado después de existir booking.
- `messages` aplica SELECT por participante; envío es RPC y una conversación cerrada es solo lectura.
- `notifications` y `favorites` son owner-only; reportes del usuario salen por RPC allowlist; decisiones administrativas son RPC.
- El hardening elimina lectura owner de filas crudas de `worker_approval_requests`; el owner recibe solo el último motivo mediante RPC. También elimina la política admin amplia de `profiles` y usa identidad mínima por RPC.

## 4. Auditoría de RPC

Todas las RPC `SECURITY DEFINER` revisadas fijan `search_path = ''`, califican objetos por esquema, derivan actor desde `auth.uid()`, validan cuenta/rol y revocan ejecución anónima. No se encontró SQL dinámico ni concatenación ejecutable. Los IDs de actor/admin no se aceptan desde cliente.

Las listas marketplace, solicitudes, bookings, reputación, conversaciones/mensajes, notificaciones, favoritos, reportes y certificación tienen límites validados y orden determinístico. El batch público de certificación y el nuevo batch admin de identidad aceptan 1–50 UUID no nulos. Permanecen dos riesgos de rendimiento bajos documentados: historial completo de revisiones de una solicitud y cola directa de aprobación no tienen paginación porque el contrato vigente no la definió; no se inventó una nueva regla en feature freeze.

## 5. Privacidad y contratos

- Marketplace/perfil/certificación/favoritos exponen allowlists; nunca coordenadas exactas, `profile_id`, contacto, estados internos o metadata Auth.
- Ubicación exacta de worker permanece en onboarding/revisión autorizada; ubicación de servicio queda entre participantes autorizados.
- Notificaciones no transportan cuerpos de chat. Realtime se usa como señal y la app reconcilia con RPC.
- Reportes owner omiten reviewer, notas internas y metadata privada; admin recibe únicamente el contexto necesario para moderar.
- El historial crudo de aprobación ya no es legible por worker. `get_my_latest_worker_rejection_reason()` devuelve un único texto propio y bloquea cuentas no activas.
- `get_admin_worker_identities(uuid[])` devuelve exactamente `id`, `first_name`, `last_name`, únicamente para perfiles con historial de aprobación y en lotes acotados; teléfono/estado/avatar no salen.
- No se encontraron `service_role`, secretos, tokens o credenciales privilegiadas en clientes.

## 6. Estados, concurrencia e idempotencia

pgTAP conserva cobertura para cuenta suspendida/deactivated en operaciones protegidas; admin también pierde privilegios si la cuenta no es elegible. Se validaron locks/constraints/estado esperado para revisión de cotización, aceptación única y booking atómico; booking `scheduled → in_progress → completion_pending → completed`; reseña única e inmutable; mensaje con UUID idempotente; lectura de notificación idempotente; favorito idempotente; duplicado de reporte; moderación terminal; solicitud/decisión de certificación.

No se añadieron transiciones de cancelación. Los timestamps autoritativos son servidor y el historial de booking se verifica por estados/actores, sin asumir orden por UUID o timestamps iguales dentro de una transacción.

## 7. Realtime, sesión, admin y Storage

- Chat filtra por conversación, RLS limita participantes, deduplica por `message_id`, limpia canal y reconcilia al conectar.
- Notificaciones filtran por `profile_id`, RLS limita owner, limpian canal y refetch canónico; el hardening invalida resultados async de un profile anterior y limpia la lista cuando cambia la identidad.
- Auth muestra carga durante restauración. El contador de operación agregado invalida hydrations anteriores, borra identidad/perfil antes de evaluar otra sesión y evita repoblar datos después de logout/user-switch.
- El token nativo sigue el adaptador `LargeSecureStore`: payload cifrado en AsyncStorage y clave en Expo SecureStore; web usa adaptador explícito separado. No se persisten claves privilegiadas.
- Next.js valida `auth.getUser()` y `get_my_admin_access()` en servidor; cada action vuelve a exigir admin y cada RPC reautoriza desde base de datos.
- Bucket `worker-portfolio` permanece privado, limita MIME/tamaño/ruta y usa URLs firmadas de 300–600 segundos según contexto. No se añadió bucket.

## 8. Hallazgos

| Severidad | Hallazgo/impacto | Corrección y validación |
|---|---|---|
| HIGH | Una hydration móvil iniciada para A podía terminar después de logout/cambio y volver a poblar contexto con A. | Contador monotónico, commit solo de operación vigente y limpieza inmediata; Jest de carrera. |
| MEDIUM | Worker rechazado podía leer toda su fila de aprobación, incluidos reviewer y `admin_notes`, aunque solo necesitaba el motivo. | Política raw queda admin-only; RPC escalar mínima owner-only; pgTAP negativo. |
| MEDIUM | Política admin de `profiles` permitía columnas completas (incluido teléfono) de workers revisados aunque UI seleccionaba nombres. | Política eliminada; RPC admin allowlist `id/first_name/last_name`, acotada a 50; pgTAP de forma exacta. |
| MEDIUM | Una respuesta async de notificaciones de A podía aterrizar después de cambiar a B por reutilizar un booleano de montaje. | Validación por `profileId`, limpieza de caché visual y reconciliación ligada a identidad. |
| LOW | Historial de quotes y cola de aprobaciones vigente no tienen paginación contractual. | Documentado; acceso está autorizado y no se cambió contrato durante freeze. |
| INFORMATIONAL | Android físico y validación funcional contra proyecto vinculado no fueron ejecutados en este pase. | Checklist en `FINAL-E2E-TEST-PLAN.md`; permanece pendiente, no PASS. |

No se encontraron hallazgos críticos abiertos. Critical/High quedaron corregidos; los Medium detectados quedaron corregidos de forma acotada.

## 9. Pruebas de hardening

`final_hardening.test.sql` agrega 20 aserciones: políticas, grants, `search_path`, acceso anónimo/no-admin, cuenta suspendida, no lectura raw del worker, motivo propio, no lectura de admin, forma exacta del contrato admin y límites 1–50. Las suites MOD-02/MOD-03 se actualizaron para consultar internamente historia con rol de prueba privilegiado sin restablecer la fuga como contrato cliente.

Los dos Jest de `auth-context` reproducen una consulta de estado pendiente que termina después del logout y un callback de perfil capturado antes del logout: ninguno puede restaurar datos anteriores. Las suites realtime existentes verifican filtro y cleanup; modelos verifican deduplicación/reconciliación y contratos de error seguros.

## 10. Pendientes explícitos

- Ejecutar y documentar los 30 pasos y 8 negativos en Android físico.
- Probar realtime/reconexión y rutas firmadas contra Supabase de desarrollo vinculado.
- Decidir paginación futura de historial de cotizaciones/cola de aprobaciones antes de cambiar contratos.
- Push, pagos, reembolsos, documentos y nuevas reglas de cancelación continúan fuera de alcance.
