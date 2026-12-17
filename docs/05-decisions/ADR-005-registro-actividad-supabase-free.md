# ADR-005 — Registro funcional propio en Supabase Free

- Estado: Aceptada
- Fecha: 2026-12-08
- Relacionados: RF-186..RF-190, RNF-105..RNF-111, MOD-15, IMP-054

## Contexto

El proyecto necesita conocer qué módulos visita una cuenta y qué interacción funcional inicia. La bitácora de respaldo registra cambios de filas y `audit_logs` registra decisiones sensibles, pero ninguno representa navegación. Los logs de plataforma de Supabase Free tienen retención corta y PGAudit observa SQL, no pantallas de la aplicación.

## Decisión

1. Crear `activity_events` como registro estructurado, minimizado y de bajo volumen.
2. Registrar únicamente módulos, pantallas y acciones pertenecientes a listas cerradas.
3. Derivar actor y hora en PostgreSQL y bloquear acceso directo a la tabla.
4. Suprimir duplicados por 60 segundos y limitar a 300 eventos por perfil y hora.
5. Hacer que el envío móvil sea best-effort y no bloquee funciones del producto.
6. Mantener `backup.change_journal` y `audit_logs` como fuentes separadas y autoritativas para sus respectivos propósitos.
7. No fijar ni automatizar una retención hasta que la política sea aprobada.

## Consecuencias

- El MVP obtiene trazabilidad funcional sin un servicio externo ni un plan de pago.
- No se capturan datos libres que eleven el riesgo de privacidad.
- Una pérdida de telemetría no afecta al negocio ni a la autorización.
- La tabla consume almacenamiento y exige monitoreo mientras la retención permanezca pendiente.
- El panel visual administrativo queda fuera de esta implementación; existe un RPC de consulta controlada.
