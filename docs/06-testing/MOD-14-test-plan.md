# Contrátame! — Plan de pruebas de MOD-14

- **Módulo:** `MOD-14`
- **Casos:** `TEST-620..TEST-661`
- **Implementación:** `IMP-030`
- **Estado:** Jest, Vitest y pgTAP aprobados; `support_tickets.test.sql` pasa sus 34 aserciones dentro de la suite local reproducible. Pruebas manuales Android diferidas para la fase final.

## Casos

| ID | Escenario esperado | Requisitos | Evidencia |
|---|---|---|---|
| `TEST-620` | Tablas existen con RLS y sin privilegios directos para `authenticated`. | RNF-093 | pgTAP |
| `TEST-621` | `anon` no ejecuta RPC de soporte; todas son `SECURITY DEFINER` con `search_path` vacío. | RNF-093 | pgTAP |
| `TEST-622` | Categoría desconocida rechazada. | RF-161 | pgTAP |
| `TEST-623` | Asunto corto rechazado. | RF-160 | pgTAP/Jest |
| `TEST-624` | Descripción corta rechazada. | RF-160 | pgTAP/Jest |
| `TEST-625` | Contexto ajeno rechazado (`42501`). | RF-162 | pgTAP |
| `TEST-626` | Par de contexto incompleto rechazado. | RF-162 | pgTAP |
| `TEST-627` | Dueño crea consulta `open`. | RF-160 | pgTAP |
| `TEST-628` | Anti-duplicado `23505`. | RF-163 | pgTAP/Jest |
| `TEST-629` | Otra categoría permitida. | RF-163 | pgTAP |
| `TEST-630` | Límite de 5 en 24 h (`54000`). | RF-163 | pgTAP/Jest |
| `TEST-631` | Dueño lista sus consultas; otro usuario no ve ajenas. | RF-164 | pgTAP |
| `TEST-632` | Otro usuario no lee ni responde consultas ajenas. | RF-164, RNF-093 | pgTAP |
| `TEST-633` | No administrador no lee la cola. | RF-166, RNF-093 | pgTAP |
| `TEST-634` | Administrador lee la cola con seguridad primero. | RF-166 | pgTAP |
| `TEST-635` | `waiting_user` sin mensaje rechazado. | RF-165, RF-166 | pgTAP/Vitest |
| `TEST-636` | Administrador resuelve con mensaje. | RF-166 | pgTAP |
| `TEST-637` | Notificación con destino seguro `support_ticket`. | RF-167 | pgTAP/Jest |
| `TEST-638` | Respuesta del dueño reabre `resolved` → `in_review`. | RF-164 | pgTAP |
| `TEST-639` | Dueño cierra la consulta. | RF-164 | pgTAP |
| `TEST-640` | `closed` es terminal. | RF-165 | pgTAP/Vitest |
| `TEST-641` | Cuenta suspendida no crea ni lista consultas. | RNF-093 | pgTAP |
| `TEST-642` | Modelo móvil: ocho categorías en orden y etiquetas de estado. | RF-161 | Jest |
| `TEST-643` | Normalización rechaza filas, categorías, contextos e IDs inválidos. | RF-162, RNF-094 | Jest |
| `TEST-644` | Errores de BD se traducen sin filtrar detalles. | RNF-094 | Jest |
| `TEST-645` | Servicio usa las RPC con parámetros correctos y rechaza respuestas inválidas. | RNF-093 | Jest |
| `TEST-646` | Formulario: errores de validación sin llamar a la RPC. | RF-160 | Jest |
| `TEST-647` | Formulario: categoría y contexto desde parámetros; un solo envío ante doble toque. | RF-160, RF-162 | Jest |
| `TEST-648` | Formulario: mensaje amigable del anti-duplicado. | RF-163 | Jest |
| `TEST-649` | La política del piloto no contiene marcadores visibles y declara que no existe una empresa registrada en esta etapa. | RF-168 | Jest |
| `TEST-650` | Términos y Privacidad se muestran como borrador con versión y vigencia. | RF-169 | Jest |
| `TEST-651` | Sin «profesional»/«empleado» en textos de ayuda y legales. | RNF-095 | Jest |
| `TEST-652` | Solo números de emergencia verificados (110, 119) y aviso de autoridades. | RF-159 | Jest |
| `TEST-653` | Todos los temas de ayuda se resuelven por clave; claves desconocidas → nulo. | RF-158 | Jest |
| `TEST-654` | Mi perfil incluye Centro de ayuda y Mis consultas. | RF-158 | Jest |
| `TEST-655` | Panel: transiciones espejo, mensaje requerido, estados desconocidos rechazados. | RF-165, RF-166 | Vitest |
| `TEST-656` | Panel: navegación incluye `/support`. | RF-166 | Vitest |
| `TEST-657` | Manual: Términos/Privacidad abren sin sesión desde Iniciar sesión y Crear cuenta. | RF-169 | Manual (NO REALIZADA) |
| `TEST-658` | Manual: notificación de soporte abre el detalle en un dispositivo. | RF-167 | Manual (NO REALIZADA) |
| `TEST-659` | Manual: lector de pantalla en formulario de soporte (radios y errores). | RF-160 | Manual (NO REALIZADA) |
| `TEST-660` | El acceso flotante tiene nombre accesible, permanece separado de las pestañas y abre el Centro de ayuda existente. | RF-171, RNF-095 | Jest/manual |
| `TEST-661` | Las páginas de consultas se fusionan sin duplicados y mantienen el orden más reciente; la pantalla ofrece carga y reintento independientes. | RF-164 | Jest/TypeScript |
| `TEST-662` | Una aceptación vigente deja pasar al área autenticada sin volver a interrumpir. | RF-184 | Jest |
| `TEST-663` | Una versión no aceptada bloquea el área autenticada hasta que la RPC confirma ambas aceptaciones. | RF-184 | Jest |
| `TEST-664` | Un error al consultar el estado no concede acceso y ofrece reintento. | RF-184, RNF-094 | Jest |
