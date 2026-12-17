# Registro de actividad y auditoría

## Alcance

Estos requisitos separan la recuperación de datos, la evidencia de decisiones sensibles y el análisis funcional de uso. No convierten la telemetría en una fuente de autorización ni registran contenido privado.

**Trazabilidad:** `RF-186..RF-190`, `RNF-105..RNF-111` → `MOD-15` → `TEST-723..TEST-735` → `IMP-054`.

| ID | Requisito funcional | Prioridad |
| --- | --- | --- |
| RF-186 | La aplicación registrará la entrada de una cuenta activa a módulos autenticados mediante un identificador de módulo y una pantalla normalizados. | Alta |
| RF-187 | La aplicación registrará aperturas relevantes de detalles y formularios sin conservar identificadores de ruta, textos introducidos ni parámetros privados. | Alta |
| RF-188 | Un administrador activo podrá consultar la actividad funcional mediante una operación paginada y limitada. | Media |
| RF-189 | Las aprobaciones, rechazos y decisiones sensibles continuarán generando evidencia autoritativa en `audit_logs` desde operaciones de servidor. | Alta |
| RF-190 | La documentación y el sistema distinguirán `backup.change_journal`, `audit_logs` y `activity_events`; ninguno sustituye a los otros. | Alta |

| ID | Requisito no funcional | Prioridad |
| --- | --- | --- |
| RNF-105 | `activity_events` aplicará minimización: no almacenará correo, teléfono, coordenadas, búsquedas, mensajes, descripciones, credenciales ni metadatos libres. | Alta |
| RNF-106 | La identidad y la hora se derivarán en PostgreSQL; clientes no tendrán acceso directo de lectura o escritura a la tabla. | Alta |
| RNF-107 | El registro funcional será best-effort y nunca bloqueará la navegación ni una operación de negocio. | Alta |
| RNF-108 | Para proteger los recursos de Supabase Free se suprimirán duplicados durante 60 segundos y se limitará cada perfil a 300 eventos por hora. | Alta |
| RNF-109 | Solo cuentas confirmadas y activas podrán registrar actividad; solo administradores activos podrán consultarla. | Alta |
| RNF-110 | La política definitiva de retención y depuración se mantendrá pendiente hasta su aprobación; no se programará un borrado silencioso. | Media |
| RNF-111 | Las reglas se validarán mediante migración reproducible, pgTAP, pruebas de clasificación de rutas y documentación de implementación. | Alta |

## Criterios de aceptación

- Una visita repetida a la misma pantalla durante 60 segundos genera como máximo un evento por sesión.
- Los identificadores reales contenidos en rutas dinámicas se transforman a nombres de pantalla fijos.
- Un usuario normal no puede leer `activity_events`; un administrador consulta como máximo 200 filas por llamada.
- La telemetría no altera el resultado de navegación si la red o el RPC fallan.
- Las decisiones sensibles permanecen en `audit_logs` y los cambios de datos para respaldo en `backup.change_journal`.
