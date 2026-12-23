# MOD-16 — Plan de pruebas de estadísticas administrativas

| Casos | Cobertura | Evidencia |
|---|---|---|
| `TEST-746..TEST-750` | Existencia, tipo de retorno, `SECURITY DEFINER`, `search_path` y privilegios de la RPC. | pgTAP |
| `TEST-751` | Rechazo de una cuenta normal. | pgTAP |
| `TEST-752..TEST-761` | Conteos de altas, recurrencia, solicitudes, trabajadores, bookings, finalización, conversión y reseñas. | pgTAP |
| `TEST-762..TEST-764` | Agrupación de zonas/categorías y serie completa de ocho semanas. | pgTAP |
| UI-16-01 | El parser acepta únicamente el contrato completo. | Vitest |
| UI-16-02 | Una respuesta parcial o con valores no numéricos se rechaza. | Vitest |
| UI-16-03 | El dashboard conserva la revisión de perfiles si la analítica no está disponible. | Build/inspección |

La validación final debe ejecutar reset local, pgTAP, TypeScript, ESLint, Vitest y build de producción del panel.
