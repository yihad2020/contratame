# Continuidad operativa y respaldos

## Alcance

Estos requisitos formalizan el plan solicitado para proteger la base de datos del MVP mientras el proyecto utiliza Supabase Free. No incorporan un proveedor adicional al producto ni cambian la aplicación móvil.

| ID | Requisito no funcional | Prioridad |
| --- | --- | --- |
| RNF-102 | Se generará un respaldo lógico completo semanal de roles, esquema y datos de PostgreSQL, verificable mediante manifiesto y SHA-256, con retención mínima de ocho semanas. | Alta |
| RNF-103 | Se generará un respaldo incremental diario a partir de la bitácora transaccional, con una ventana solapada de 48 horas y retención mínima de 30 días. Los eventos se deduplican por su identificador monotónico al restaurar. | Alta |
| RNF-104 | Cada inserción, actualización o eliminación de las tablas de negocio se registrará automáticamente en una bitácora privada con transacción, fecha, tabla, clave primaria, estado anterior/nuevo y actor disponible. La bitácora no se expondrá a clientes y no se presentará como equivalente a WAL/PITR. | Alta |

## Criterios de aceptación

- La bitácora cubre todas las tablas de negocio implementadas y registra `INSERT`, `UPDATE` y `DELETE` en la misma transacción del cambio.
- `anon`, `authenticated` y `service_role` no tienen acceso al esquema de respaldo.
- Cada archivo contiene un manifiesto, tamaño y SHA-256 de sus cargas.
- El proceso automático cifra el archivo antes de almacenarlo fuera de Supabase.
- Una restauración de prueba trimestral valida full + incrementales en un entorno aislado.
- El procedimiento documenta que los binarios de Supabase Storage necesitan un respaldo separado; el dump de PostgreSQL solo conserva sus metadatos.
