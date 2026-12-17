# Plan de pruebas — MOD-15 Registro de actividad y auditoría

| ID | Verificación | Nivel | Estado |
| --- | --- | --- | --- |
| TEST-723 | Tabla minimizada, PK, FK, índices y RLS | pgTAP | Implementado |
| TEST-724 | Sin acceso directo para `anon` o `authenticated` | pgTAP | Implementado |
| TEST-725 | RPC con `SECURITY DEFINER` y `search_path` vacío | pgTAP | Implementado |
| TEST-726 | Cuenta activa registra evento permitido | pgTAP | Implementado |
| TEST-727 | Actor y hora no son controlables por el cliente | pgTAP | Implementado |
| TEST-728 | Duplicado inmediato se suprime | pgTAP | Implementado |
| TEST-729 | Pantalla arbitraria o sesión nula se rechazan | pgTAP | Implementado |
| TEST-730 | Cuenta suspendida o no confirmada se rechaza | pgTAP | Implementado |
| TEST-731 | Usuario normal no puede consultar el registro | pgTAP | Implementado |
| TEST-732 | Administrador consulta salida minimizada y limitada | pgTAP | Implementado |
| TEST-733 | Rutas dinámicas se convierten en nombres sin identificadores | Jest | Implementado |
| TEST-734 | Rutas públicas o desconocidas no generan eventos | Jest | Implementado |
| TEST-735 | La navegación continúa ante una falla de telemetría | Revisión de componente | Implementado |
| TEST-736 | Los filtros aceptan solo módulos, acciones y UUID válidos | Vitest | Implementado |
| TEST-737 | La navegación administrativa incluye Actividad y mantiene retirada Certificaciones | Vitest | Implementado |
| TEST-738 | La ruta `/activity` compila como página dinámica y maneja error, vacío y paginación | TypeScript, ESLint y build Next.js | Implementado |

La evidencia automatizada reside en `supabase/tests/database/activity_audit.test.sql`, `apps/mobile/src/modules/activity/__tests__/activity-route.test.ts`, `apps/admin/src/lib/activity-view.test.ts` y `apps/admin/src/lib/navigation.test.ts`.
