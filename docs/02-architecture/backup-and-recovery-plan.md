# Plan de respaldo y recuperación — Supabase Free

**Fecha:** 2026-12-05

**Requisitos:** RNF-102, RNF-103, RNF-104

**Decisión:** ADR-004

**Implementación:** IMP-053

## 1. Objetivo

Proteger los datos de Contrátame! con un esquema reproducible, económico y verificable mientras se utiliza Supabase Free. El plan combina tres capas solicitadas por tutoría:

| Capa | Frecuencia | Contenido | Retención |
| --- | --- | --- | --- |
| Full | Domingo 03:00 (Bolivia) | Roles, esquema y todos los datos PostgreSQL mediante `supabase db dump` | 56 días |
| Incremental | Diario 02:15 (Bolivia) | Eventos de las últimas 48 horas de `backup.change_journal` | 30 días |
| Transaccional | En cada cambio | Evento dentro de la misma transacción de `INSERT`, `UPDATE` o `DELETE` | Hasta su respaldo incremental y política operativa de depuración |

El solapamiento incremental de 48 horas permite recuperar una ejecución diaria omitida. Los eventos se identifican con `id` monotónico y se deduplican durante la restauración.

## 2. Justificación

Supabase Free no incluye respaldos administrados descargables ni recuperación a un punto en el tiempo. La documentación oficial recomienda exportaciones con CLI para proyectos Free. PITR utiliza snapshots físicos y archivado WAL, por lo que no puede reproducirse honestamente con triggers SQL.

Fuentes oficiales consultadas:

- [Database Backups](https://supabase.com/docs/guides/platform/backups)
- [Free Plan Backups](https://supabase.com/kb/faqs/platform/free-plan-backups)
- [Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Supabase Pricing](https://supabase.com/pricing)

## 3. Arquitectura

```text
Cambio en tabla pública
        │ misma transacción
        ▼
backup.change_journal (privado)
        │ exportación diaria
        ▼
ZIP + manifiesto + SHA-256
        │ AES-256 / PBKDF2
        ▼
Artifact cifrado fuera de Supabase

Base PostgreSQL ── full semanal ──► artifact cifrado
```

La bitácora conserva clave primaria, fila anterior/nueva, fecha, identificador de transacción y actor cuando existe. El esquema `backup` no forma parte de los esquemas expuestos por Data API y carece de permisos para `anon`, `authenticated` y `service_role`.

## 4. Automatización

El workflow `.github/workflows/database-backups.yml` ejecuta:

- incremental diario a las 02:15 de Bolivia;
- full los domingos a las 03:00 de Bolivia;
- ejecución manual de cualquiera de los dos modos.

Antes de activarlo se deben crear secretos de repositorio:

1. `SUPABASE_ACCESS_TOKEN`: token de Supabase con el alcance mínimo necesario para leer la base del proyecto indicado por `SUPABASE_PROJECT_REF`.
2. `BACKUP_ENCRYPTION_PASSWORD`: frase aleatoria extensa, custodiada fuera del repositorio.

El workflow valida SHA-256, cifra con AES-256-CBC/PBKDF2 y solo entonces publica el artifact. Ningún secreto se versiona.

Ejecución local:

```powershell
$env:SUPABASE_PROJECT_REF = 'nsevkemccmelkdialhpw'
$env:SUPABASE_ACCESS_TOKEN = '<token protegido>'
./scripts/backups/Invoke-ContratameBackup.ps1 -Mode Incremental
./scripts/backups/Invoke-ContratameBackup.ps1 -Mode Full
./scripts/backups/Test-ContratameBackup.ps1 -ArchivePath ./.backups/<archivo>.zip
```

## 5. Procedimiento de restauración

1. Crear un proyecto Supabase aislado e inicializado; una base PostgreSQL vacía no contiene los esquemas administrados `auth`, `storage`, `extensions` y `vault`. Nunca ensayar primero sobre producción.
2. Descargar el full válido más reciente y descifrarlo fuera del repositorio.
3. Validar el manifiesto y los SHA-256 con `Test-ContratameBackup.ps1`.
4. Restaurar `roles.sql`, luego `schema.sql` y finalmente `data.sql` con `session_replication_role = replica`, siguiendo el procedimiento oficial de Supabase CLI. El dump de datos incluye identidades de `auth` y metadatos de `storage`; los binarios de Storage se recuperan por separado.
5. Leer la colección `rows` de cada incremental posterior, ordenar por `id`, deduplicar el solapamiento y aplicar únicamente eventos posteriores al full mediante una herramienta de replay revisada.
6. Desactivar temporalmente la captura con `set contratame.backup_replay = 'on'` solo en la sesión aislada de replay.
7. Ejecutar pgTAP, conteos críticos, autenticación de prueba y recorridos cliente/trabajador/admin.
8. Registrar fecha, operador, full, incrementales, tiempos, resultado y evidencia redactada.

No se automatiza el replay sobre producción: exige revisión humana para evitar sobrescribir datos válidos.

## 6. Objetivos y límites

- **RPO operativo:** hasta 24 horas ante pérdida total de Supabase, porque el incremental externo es diario. Mientras PostgreSQL permanece disponible, cada cambio se encuentra en la bitácora inmediata.
- **RTO objetivo:** cuatro horas para una restauración pequeña del MVP, sujeto a disponibilidad del servicio y revisión.
- Los dumps de base de datos no incluyen los binarios de Supabase Storage; solo sus metadatos. Las fotos deben copiarse por separado antes de declarar cobertura integral.
- No se capturan las tablas internas administradas de `auth` mediante triggers propios. El full sí usa la herramienta oficial para exportar los datos soportados.
- La bitácora es lógica y no reemplaza PITR/WAL. Si el proyecto requiere RPO cercano a minutos, debe evaluarse el plan de pago con PITR.

## 7. Pruebas y mantenimiento

- Cada migración debe evaluar si agrega una tabla de negocio y, de ser así, añadir su trigger y prueba.
- El workflow debe revisarse semanalmente; una falla abre una acción correctiva inmediata.
- Se realizará una restauración aislada trimestral y antes de una entrega importante.
- La contraseña de cifrado se rota semestralmente y después de cualquier exposición sospechada.
- Los artifacts vencidos se eliminan por la política de retención; la depuración de la bitácora solo procede después de confirmar respaldos externos válidos.

La primera restauración aislada se completó el 2026-12-07 a partir del artifact cifrado `full-20261206T202624Z`. El archivo se descifró, validó por manifiesto/SHA-256 y restauró en una base local desechable con plataforma Supabase inicializada. Los conteos críticos, Auth, metadatos Storage, claves foráneas, RLS y triggers coincidieron; la base temporal y todo material descifrado se eliminaron después de registrar la evidencia.
