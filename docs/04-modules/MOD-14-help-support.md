# MOD-14 — Ayuda, soporte y documentos legales

- **Estado:** Implementado; pgTAP aprobado localmente (34 aserciones) dentro de la suite reproducible de base de datos
- **Requisitos:** `RF-158..RF-171`, `RF-184`, `RNF-093..RNF-096`
- **Pruebas:** `TEST-620..TEST-664`
- **Registro:** `IMP-030`, `IMP-062`

## 1. Modelo

```text
profiles 1──N support_tickets 1──N support_ticket_messages
                   │
                   └── related_entity_type/id (service_request | booking | conversation | worker_profile | review)
notifications ← support_ticket_updated (related support_ticket)
```

- `support_tickets`: categoría cerrada, asunto, descripción, contexto opcional, `status`, `last_staff_reply_at`, `resolved_at`, `closed_at`, marcas de tiempo.
- `support_ticket_messages`: `is_staff`, cuerpo 2–2000.
- Trigger `private.enforce_support_ticket_lifecycle` + `private.support_ticket_transition_allowed`.
- Reemplaza la propuesta `support_cases` (ver `docs/03-database/modelo-datos-actual-y-propuesto-es.md`).

## 2. Contrato RPC

| RPC | Quién | Notas |
|---|---|---|
| `create_support_ticket(category, subject, description, related_type, related_id)` | dueño activo | lock consultivo, anti-duplicado `23505`, límite diario `54000` |
| `list_my_support_tickets(offset, limit)` | dueño activo | `setof jsonb`, sin mensajes |
| `get_my_support_ticket(id)` | dueño activo | con mensajes; `null` si no es suyo |
| `reply_my_support_ticket(id, body)` | dueño activo | `waiting_user`/`resolved` → `in_review` |
| `close_my_support_ticket(id)` | dueño activo | terminal |
| `admin_list_support_tickets(status, category, offset, limit)` | admin | seguridad primero; nombre del solicitante |
| `admin_get_support_ticket(id)` | admin | incluye correo y estado de cuenta |
| `admin_update_support_ticket(id, status, message)` | admin | mensaje obligatorio para `waiting_user`/`resolved`; notifica |

## 3. Móvil

- `src/modules/legal/`: `legal-config.ts` (política vigente para el alcance inicial), `legal-content.ts` (Términos 8 secciones, Privacidad 11), `help-content.ts` (temas y números verificados), pantallas `HelpCenterScreen`, `HelpTopicScreen`, `LegalDocumentScreen`, `LegalAcceptanceGate` y `LegalLinks`.
- `src/modules/support/`: modelo, servicio y pantallas `SupportTicketFormScreen`, `SupportTicketsScreen`, `SupportTicketDetailScreen`; «Mis consultas» pagina de 20 en 20, fusiona por identificador y conserva lo ya cargado ante errores de páginas posteriores.
- Rutas: `app/legal/terms.tsx`, `app/legal/privacy.tsx` (públicas), `app/(app)/help/index.tsx`, `app/(app)/help/[topic].tsx`, `app/(app)/support/index.tsx`, `new.tsx`, `[ticketId].tsx`.
- Mi perfil: grupo «Ayuda y soporte».
- Navegación autenticada: ilustración transparente y compacta de la mascota sobre la barra inferior, separada de las cinco pestañas, con acceso directo al Centro de ayuda y espacio inferior reservado para no ocultar contenido.

## 4. Panel administrativo

`/support` y `/support/[ticketId]`, acción de servidor `updateSupportTicket` con `requireAdmin` y validación espejo (`lib/support-model.ts`); PostgreSQL es la autoridad.

## 5. Aceptación

La versión de `legal-config.ts` se registra al crear la cuenta (`legal_acceptances`, IMP-032). La migración `20261219010000_publish_legal_documents.sql` publica Términos y Privacidad `2026-12-19` como vigentes y `LegalAcceptanceGate` exige su aceptación inmutable antes de mostrar funciones autenticadas (IMP-063).

## 6. Pendientes

Revisión jurídica externa periódica, definición registral de la entidad operadora cuando corresponda, adjuntos (no incluidos), número de ambulancias y canal del VDDUC sin verificar.
