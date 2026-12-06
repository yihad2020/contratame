# Plan de pruebas — Respaldo y recuperación

**Requisitos:** RNF-102, RNF-103, RNF-104

**Implementación:** IMP-053

## Automatización

| ID | Verificación | Evidencia esperada |
| --- | --- | --- |
| TEST-BKP-001 | El esquema, tabla y función de captura existen con `SECURITY DEFINER` y `search_path = ''`. | pgTAP aprobado |
| TEST-BKP-002 | `anon`, `authenticated` y `service_role` no acceden a `backup`. | pgTAP aprobado |
| TEST-BKP-003 | Insertar, actualizar y eliminar genera tres eventos ordenados con snapshots correctos. | pgTAP aprobado |
| TEST-BKP-004 | Actor, fecha e identificador de transacción quedan registrados. | pgTAP aprobado |
| TEST-BKP-005 | Un archivo generado contiene manifiesto, tamaños y SHA-256 válidos. | `Test-ContratameBackup.ps1` aprobado |

## Restauración trimestral

1. Descargar y descifrar el full más reciente.
2. Verificar manifiesto y hashes.
3. Restaurar en un proyecto aislado.
4. Aplicar incrementales posteriores, ordenados y deduplicados por `id`.
5. Ejecutar todos los pgTAP y comparar conteos de perfiles, trabajadores, solicitudes, bookings, mensajes y reseñas.
6. Probar inicio de sesión y un recorrido cliente/trabajador/admin con cuentas de prueba.
7. Registrar RPO observado, RTO observado, errores y acciones correctivas.

Una prueba de integridad del ZIP no sustituye la restauración trimestral completa.
