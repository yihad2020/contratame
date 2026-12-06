# ADR-004 — Respaldo lógico en Supabase Free

- Estado: Aceptada
- Fecha: 2026-12-05
- Relacionados: RNF-102, RNF-103, RNF-104, IMP-053

## Contexto

El tutor exige full semanal, incremental diario y respaldo de cada transacción. Supabase Free no ofrece respaldos administrados ni PITR. El proyecto debe lograr una protección útil sin introducir otro backend ni afirmar capacidades inexistentes.

## Decisión

1. Generar un full lógico semanal con la CLI oficial de Supabase.
2. Registrar `INSERT`, `UPDATE` y `DELETE` de las tablas de negocio en `backup.change_journal`, dentro de la misma transacción.
3. Exportar diariamente una ventana solapada de 48 horas como incremental verificable.
4. Cifrar y guardar full e incrementales fuera de Supabase mediante GitHub Actions.
5. Mantener `backup` fuera de Data API y sin permisos de roles cliente ni `service_role`.
6. Probar restauraciones en un proyecto aislado; no ejecutar replay automático sobre producción.

## Consecuencias

- Se satisface el plan académico con infraestructura gratuita y trazabilidad por transacción.
- El RPO ante pérdida total es diario, no instantáneo.
- La bitácora aumenta almacenamiento y escritura; deberá depurarse únicamente después de verificar exportaciones.
- No existe restauración exacta a cualquier instante ni captura WAL. Esa capacidad requiere PITR administrado.
- Los binarios de Storage quedan fuera del dump PostgreSQL y necesitan una copia separada.
