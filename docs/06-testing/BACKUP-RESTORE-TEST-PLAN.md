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

## Evidencia de restauración — 2026-12-07

- Fuente: workflow remoto exitoso `47697622146`, artifact cifrado `full-20261206T202624Z`.
- Integridad: descifrado correcto; manifiesto, tamaños y SHA-256 aprobados.
- Destino: base Supabase local desechable `contratame_restore_20261207`; producción no fue modificada.
- Compatibilidad: la pila local tenía una versión anterior de los esquemas administrados. El ensayo inicial confirmó que una base PostgreSQL vacía no es un destino válido. Se inicializaron `auth`, `storage`, extensiones y Realtime antes de repetir la restauración; las adaptaciones locales no modificaron el artifact original.
- Conteos coincidentes: `auth.users` 28, `profiles` 28, `worker_profiles` 19, `service_requests` 5, `bookings` 2, `messages` 9, `reviews` 2, buckets 2, objetos Storage 18 y eventos transaccionales 21.
- Integridad referencial: cero perfiles sin usuario Auth y cero restricciones no validadas.
- Seguridad/automatización restaurada: 26 tablas públicas con RLS y 57 triggers de negocio.
- Límite confirmado: se restauraron metadatos de Storage, no los 18 binarios; los objetos requieren el procedimiento independiente documentado por Supabase.
- Resultado: **APROBADO para la capa PostgreSQL lógica**. La cobertura integral continúa condicionada al respaldo independiente de binarios Storage.
