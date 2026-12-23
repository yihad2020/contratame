# Contrátame! — Módulos

Esta sección documenta el objetivo, alcance, responsabilidades, reglas, datos, seguridad y trazabilidad de cada módulo funcional.

## Módulos implementados

- `MOD-01-authentication-user-profiles.md` — `MOD-01 — Autenticación y perfiles de usuario`, implementación `IMP-001`.
- `MOD-02-worker-profile-onboarding.md` — `MOD-02 — Perfil profesional y onboarding del trabajador`, implementación `IMP-003`.
- `MOD-03-admin-worker-approval.md` — `MOD-03 — Aprobación administrativa de trabajadores`, implementación `IMP-005`.
- `MOD-04-marketplace-search.md` — `MOD-04 — Marketplace / Explorar`, implementación `IMP-006`, completo y validado.
- `MOD-05-public-worker-profile.md` — `MOD-05 — Perfil público del trabajador`, implementación `IMP-007`.
- `MOD-06-service-requests.md` — `MOD-06 — Solicitudes directas de servicio`, implementación `IMP-008`.
- `MOD-07-quotes.md` — `MOD-07 — Cotizaciones, revisiones y aceptación`, implementación `IMP-009`.
- `MOD-08-booking-lifecycle.md` — `MOD-08 — Ciclo de vida de la contratación`, implementación `IMP-010`.
- `MOD-17-booking-exceptions.md` — Cancelación, reprogramación, inasistencia y disputas, implementación `IMP-067`.
- `MOD-09-reviews.md` — `MOD-09 — Reseñas`, implementación `IMP-011`.
- `MOD-10-chat.md` — `MOD-10 — Chat / Mensajería en tiempo real`, implementación `IMP-012`, validación automatizada completa.
- `MOD-11-notifications.md` — `MOD-11 — Notificaciones`, implementación `IMP-013`, validación automatizada completa.
- `MOD-12-favorites-reports.md` — `MOD-12 — Favoritos, Reportes y Moderación Administrativa`, implementación `IMP-014`, validación pendiente.
- `MOD-13-certification.md` — implementación histórica superada por `ADR-001`; retirada de la interfaz y cerrada para clientes por `IMP-025` (verificación gratuita derivada de la aprobación). Premium queda para la versión 2.
- `MOD-14-help-support.md` — `MOD-14 — Ayuda, soporte y documentos legales`, implementación `IMP-030`; pgTAP no ejecutado.
- `MOD-15-activity-audit.md` — `MOD-15 — Registro de actividad y auditoría`, implementación `IMP-054`.
- `MOD-16-admin-statistics.md` — `MOD-16 — Estadísticas administrativas de la plataforma`, implementación `IMP-059`.

Cada implementación significativa deberá enlazar su módulo con requisitos `RF-XXX`/`RNF-XXX`, pruebas `TEST-XXX` y un registro `IMP-XXX`.
