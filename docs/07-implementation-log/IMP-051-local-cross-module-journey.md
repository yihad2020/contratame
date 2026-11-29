# IMP-051 — Recorrido integrado local entre módulos

**Fecha:** 2026-11-29  
**Alcance:** validación de integración local, sin dispositivo ni proyecto remoto  
**Módulos:** `MOD-03`, `MOD-04`, `MOD-06`, `MOD-07`, `MOD-08`, `MOD-09`, `MOD-11`  
**Requisitos:** requisitos y criterios de aceptación vigentes de los módulos indicados; no se agregan reglas de negocio

## Objetivo

Comprobar en un único recorrido reproducible que los módulos principales colaboran correctamente. Las pruebas existentes ya validaban cada contrato por separado; este control enlaza la decisión administrativa, el descubrimiento público y el ciclo privado de contratación hasta la reputación resultante.

## Implementación

Se agregó `supabase/tests/database/final_cross_module_journey.test.sql` con 21 aserciones. El escenario:

1. provisiona localmente cliente, trabajador, administrador y cuenta ajena;
2. demuestra que un cliente no puede aprobar una solicitud laboral;
3. aprueba el perfil con el administrador y comprueba auditoría;
4. descubre al trabajador aprobado en el marketplace;
5. crea una solicitud y mantiene oculta la ubicación exacta antes del booking;
6. crea y acepta una cotización, congelando el precio acordado;
7. bloquea lectura y confirmación para una cuenta ajena;
8. recorre `scheduled → in_progress → completion_pending → completed` con los actores correctos;
9. crea una reseña derivada del booking completado, actualiza reputación y genera avisos;
10. rechaza una segunda reseña para el mismo booking.

El archivo usa correos `.invalid`, UUID reservados en el rango `fa*` y `ROLLBACK`. No usa el proyecto Supabase remoto, datos reales, emulador ni dispositivo Android.

## Validación

| Control | Resultado |
| --- | --- |
| Recorrido transversal aislado | 1 archivo, 21/21 aserciones aprobadas |
| Suite pgTAP completa | 23 archivos, 1.063/1.063 aserciones aprobadas |
| Proyecto Supabase remoto | no accedido ni modificado |
| Emulador / Android físico | no utilizados |

## Límites

- La prueba confirma contratos de base de datos y autorización, no presentación visual, permisos nativos, biometría, conectividad móvil ni comportamiento del sistema operativo.
- Chat, favoritos, reportes y soporte mantienen sus suites específicas; no se duplican en este recorrido porque no forman parte de la cadena transaccional solicitud–contratación–reseña.
- La validación Android física y la revisión legal continúan pendientes y se mantienen explícitamente separadas.
