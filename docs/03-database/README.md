# Contrátame! - Documentación de base de datos

## Documentos principales

- `logical-schema-v1.md` - Esquema lógico congelado del proyecto.
- `conceptual-erd-v1.md` - Modelo entidad-relación conceptual.
- `entity-inventory.md` - Inventario detallado de entidades.
- `modelo-datos-actual-y-propuesto-es.md` - Revisión en español del modelo implementado y ampliaciones propuestas para confianza, soporte y ayuda.
- `diagrama-clases-actual-es.mmd` - Fuente Mermaid del diagrama de clases actual.
- `diagrama-confianza-soporte-propuesto-es.mmd` - Fuente Mermaid de la ampliación conceptual no implementada.
- `diagrama-premium-v2-propuesto-es.mmd` - Fuente Mermaid de la suscripción Premium propuesta para la segunda versión.
- `../02-architecture/backup-and-recovery-plan.md` - Plan operativo de full semanal, incremental diario y bitácora transaccional privada.

## Bitácora de respaldo

La migración `20261205010000_backup_change_journal.sql` crea el esquema privado `backup`, registra cada cambio de las tablas de negocio y sirve como fuente de incrementales. No se expone por Data API ni sustituye WAL/PITR.

## Actividad y auditoría

La migración `20261208010000_activity_audit_log.sql` agrega `activity_events` para navegación funcional minimizada. No sustituye `audit_logs` ni `backup.change_journal`; no recibe texto libre y solo se escribe y consulta mediante RPC controladas.

## Versión imprimible

La versión diagramada para revisión académica se genera en:

`output/pdf/modelado-datos-contratame-es.pdf`
