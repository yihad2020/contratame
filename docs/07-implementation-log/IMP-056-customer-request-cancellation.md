# IMP-056 — Cancelación de solicitud por el cliente

**Fecha:** 2026-12-14
**Módulos:** `MOD-06`, integración con `MOD-07`, `MOD-10` y `MOD-11`
**Requisitos:** `RF-191`, `RNF-112`
**Migración:** `20261214010000_customer_request_cancellation.sql`

## Alcance

Se permite al cliente propietario cancelar una solicitud `pending` o `quoted` mientras no exista un booking. No se implementa cancelación de trabajos contratados, reprogramación, no-show ni disputas.

## Implementación

- `cancel_my_service_request(uuid)` deriva el actor, bloquea la solicitud y vuelve a comprobar propiedad, estado y ausencia de booking.
- La solicitud queda `cancelled` y la cotización vigente queda `rejected`; ninguna revisión se elimina.
- La conversación se conserva cerrada para consulta histórica y el backend existente bloquea mensajes nuevos.
- El trabajador recibe `service_request_cancelled` con una referencia navegable a la solicitud y texto sin datos privados.
- Todas las mutaciones y la notificación pertenecen a una sola transacción.
- El detalle móvil muestra una acción destructiva solo al cliente elegible y exige confirmación explícita.

## Validación ejecutada

| Control | Resultado |
| --- | --- |
| Mobile TypeScript | Aprobado |
| Mobile ESLint | Aprobado, 0 errores |
| Mobile Jest | 61 suites, 411 pruebas aprobadas |
| Reset Supabase local | Aprobado; 27 migraciones aplicadas desde una base vacía |
| pgTAP completo | Aprobado; 25 archivos y 1.127 pruebas |
| Lint de esquemas `public`, `private`, `backup` | Aprobado, sin errores ni advertencias |
| Despliegue remoto | No realizado |

## Seguridad

- La app no envía identidad del cliente ni estado deseado.
- `anon` no ejecuta la RPC y `authenticated` mantiene prohibido el `UPDATE` directo.
- La operación usa `SECURITY DEFINER`, `search_path = ''` y un lock sobre la solicitud.
- Los errores visibles no exponen SQL, identidades ni datos de ubicación.
