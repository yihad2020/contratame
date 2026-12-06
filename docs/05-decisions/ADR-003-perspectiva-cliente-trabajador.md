# ADR-003 — Perspectiva cliente / trabajador

- Estado: Aceptada
- Fecha: 2026-11-21
- Relacionados: RF-146..RF-150, RNF-090, IMP-028, MOD-06, MOD-08, MOD-11

## Contexto

Solicitudes y Mis trabajos mostraban dos pestañas («Como cliente / Como trabajador») a todas las cuentas, aunque la mayoría solo es cliente. La rama `worker` de las RPC de listado no verificaba la aprobación del perfil laboral.

## Decisión

1. Modo cliente por defecto para todas las cuentas; no hay selección de rol al registrarse.
2. El modo trabajador es una preferencia de presentación disponible solo cuando `get_my_worker_mode_eligibility()` confirma una cuenta activa con perfil laboral aprobado.
3. Un único selector en Inicio; las pantallas de listado muestran una sola perspectiva con una etiqueta del modo actual.
4. La preferencia se guarda por cuenta en el dispositivo y se revalida al cargar, al volver a Inicio y al volver a primer plano. Ante error o revocación: modo cliente.
5. PostgreSQL sigue siendo la autoridad: la rama `worker` de los listados devuelve filas solo para trabajadores elegibles. Las RPC de detalle y acción no cambian (autorizan por participación).

## Consecuencias

- Un trabajador suspendido deja de ver su bandeja de trabajador, pero puede abrir por enlace un trabajo en curso ya aceptado.
- Un aviso de trabajador abierto en modo cliente muestra el detalle con la perspectiva autorizada por el servidor; no se cambia el modo automáticamente.
- Si la red falla al validar, el trabajador ve temporalmente el modo cliente (fallo seguro).
