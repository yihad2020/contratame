# MOD-16 — Estadísticas administrativas de la plataforma

**Objetivo:** ofrecer una visión agregada del crecimiento, la demanda y el cumplimiento del servicio sin exponer información privada ni crear perfiles conductuales.

## Requisitos funcionales

| ID | Requisito | Prioridad |
|---|---|---|
| `RF-196` | El administrador podrá consultar la cantidad de cuentas usuarias no administrativas creadas en cada una de las últimas ocho semanas y el total de la semana vigente en horario de Bolivia. | Alta |
| `RF-197` | El administrador podrá consultar cuántos clientes distintos realizaron más de una solicitud de servicio. | Alta |
| `RF-198` | El administrador podrá identificar las zonas públicas con mayor cantidad de solicitudes, agrupando diferencias de mayúsculas y espacios. | Alta |
| `RF-199` | El resumen mostrará solicitudes de los últimos 30 días, total histórico, clientes con solicitudes, trabajadores aprobados, contrataciones y trabajos completados. | Alta |
| `RF-200` | El resumen calculará conversión de solicitud a contratación, tasa de finalización, calificación promedio y cantidad de reseñas. | Alta |
| `RF-201` | El administrador podrá comparar la demanda por categoría y la distribución de solicitudes por estado. | Media |

## Requisitos no funcionales

| ID | Requisito | Prioridad |
|---|---|---|
| `RNF-114` | Las estadísticas se obtendrán mediante una operación agregada, acotada y exclusiva para administradores activos. | Alta |
| `RNF-115` | La salida no contendrá coordenadas exactas, direcciones, mensajes, búsquedas, correos, teléfonos ni identidades individuales. | Alta |
| `RNF-116` | Las semanas se calcularán con `America/La_Paz`; los periodos y denominadores se comunicarán de forma explícita en la interfaz. | Alta |
| `RNF-117` | Ante una respuesta incompleta o una migración aún no desplegada, el panel no mostrará cifras parciales como si fueran válidas. | Alta |
| `RNF-118` | La implementación reutilizará PostgreSQL/Supabase y el panel Next.js existentes, sin incorporar servicios de analítica externos. | Media |

## Criterios de aceptación

1. Las tres métricas solicitadas —usuarios nuevos por semana, clientes con más de una solicitud y zonas más demandadas— aparecen en el resumen.
2. Un cliente con tres solicitudes cuenta una sola vez como recurrente.
3. Las zonas `Equipetrol`, ` equipetrol ` y sus variantes de mayúsculas pertenecen al mismo grupo.
4. La conversión usa `bookings / service_requests`; la finalización usa bookings `completed / total bookings`.
5. Si un denominador es cero, la tasa mostrada es cero y no `NaN` ni infinita.
6. Un usuario no administrador no puede ejecutar la consulta.
7. El panel sigue permitiendo revisar perfiles aunque las estadísticas todavía no estén desplegadas.

## Exclusiones

- Ubicación exacta o direcciones de solicitudes.
- Analítica publicitaria, huellas digitales o seguimiento entre dispositivos.
- Predicciones automáticas, segmentación de personas o decisiones administrativas automatizadas.
- Métricas de ingresos o comisiones, porque Contrátame! no procesa el pago del servicio.
