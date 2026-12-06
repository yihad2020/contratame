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

## Activación externa pendiente

El código no puede inventar ni almacenar credenciales. Para activar el workflow deben configurarse `SUPABASE_ACCESS_TOKEN` y `BACKUP_ENCRYPTION_PASSWORD` como secretos del repositorio. Hasta entonces la automatización está preparada, pero no ejecutándose.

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
| Migración remota | Aplicada a `contratame-dev`; 26 triggers y privilegios denegados verificados |

La primera restauración integral en un proyecto aislado permanece pendiente hasta disponer de un artifact remoto cifrado y un proyecto destino. La automatización programada también requiere que el workflow llegue a la rama predeterminada y que se configuren sus dos secretos.
