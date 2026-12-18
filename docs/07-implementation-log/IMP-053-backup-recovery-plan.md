# IMP-053 — Plan de respaldo y recuperación en Supabase Free

**Fecha:** 2026-12-05

**Alcance:** continuidad operativa transversal

**Requisitos:** RNF-102, RNF-103, RNF-104

**Decisión:** ADR-004

## Cambios

- Se creó `backup.change_journal`, privado y fuera de Data API.
- Triggers cubren las 26 tablas de negocio existentes y registran cada `INSERT`, `UPDATE` y `DELETE` dentro de su transacción.
- Se agregaron exportaciones reproducibles para full e incremental con manifiesto y SHA-256.
- Se agregó validación local de archivos y retención de 56/30 días.
- GitHub Actions programa incremental diario y full semanal, cifra antes de publicar el artifact y no versiona secretos.
- Se documentaron restauración aislada, RPO/RTO, límites de Supabase Free y exclusión de binarios Storage.

## Activación externa

`SUPABASE_ACCESS_TOKEN` y `BACKUP_ENCRYPTION_PASSWORD` se configuraron como secretos del repositorio y el workflow quedó activo en `main`. Ningún secreto se almacena en el código.

La primera ejecución remota reveló una diferencia entre versiones del CLI: el resultado JSON incremental puede llegar como arreglo de nivel superior o como objeto con `rows`. El exportador ahora normaliza ambos formatos, conserva correctamente arreglos de una sola fila y acepta un arreglo vacío. La corrección se validó con los tres casos antes de repetir la ejecución remota.

Supabase CLI se fijó en la versión `3.5.0` dentro del workflow. Esto hace reproducible la automatización y evita que cada ejecución consulte dinámicamente la versión `latest`, operación que puede fallar por el límite público de la API de GitHub.

## Validación requerida

| Control | Resultado |
| --- | --- |
| Reconstrucción local de 25 migraciones | Aprobada |
| pgTAP completo | 24 archivos, 1.083 pruebas aprobadas |
| pgTAP específico de respaldo | 20 pruebas aprobadas |
| Lint de esquemas `public`, `private`, `backup` | Sin errores |
| Cobertura de tablas de negocio | 26 tablas / 26 triggers |
| Sintaxis PowerShell | Aprobada |
| Full local + manifiesto/SHA-256 | Generado y validado |
| Incremental local + manifiesto/SHA-256 | Generado y validado |
| Parser incremental: arreglo, objeto `rows` y resultado vacío | Generado y validado |
| Migración remota | Aplicada a `contratame-dev`; 26 triggers y privilegios denegados verificados |
| Workflow incremental remoto | Aprobado; artifact cifrado generado y retenido |
| Workflow full remoto | Aprobado; ejecución `47697622146` y artifact `full-20261206T202624Z` |
| Descifrado e integridad del artifact full | Aprobados; manifiesto, tamaños y SHA-256 válidos |
| Restauración PostgreSQL lógica aislada | Aprobada el 2026-12-07; conteos críticos, Auth, metadatos Storage, FK, RLS y triggers verificados |

La restauración lógica aislada confirmó que el dump contiene identidades Auth y metadatos Storage. También confirmó el límite documentado: los binarios de Storage no forman parte de `supabase db dump` y requieren copia independiente antes de declarar recuperación integral de archivos. El destino de ensayo debe ser una plataforma Supabase inicializada; una base PostgreSQL vacía carece de sus esquemas administrados.
