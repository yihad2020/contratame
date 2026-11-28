# IMP-048 — Punto de control de estabilización de fase 0

**Fecha:** 2026-11-28
**Alcance:** transversal — aplicación móvil, panel administrativo, migraciones y pruebas
**Estado:** validación automatizada local completa; Android físico y Supabase remoto permanecen pendientes

## Objetivo

Consolidar en un punto recuperable los cambios desarrollados después de `636d9e0`, separar el código fuente de los artefactos locales y comprobar que el estado integrado del repositorio puede compilarse y reproducir su base de datos desde cero.

## Cambios de estabilización

- Se agregó una política raíz de `.gitignore` para caches de Gradle/Jest/Vitest, herramientas descargadas, APK, renders documentales y carpetas temporales. Ningún archivo fue eliminado.
- Se corrigió la única advertencia de ESLint moviendo el import del test de seguridad del dispositivo al encabezado del módulo, sin cambiar su comportamiento.
- Se actualizaron tres supuestos obsoletos de pgTAP:
  - favoritos ahora distingue las notificaciones de aprobación creadas por `IMP-026`;
  - avatar comprueba el bloqueo actual de eliminación SQL directa de Supabase Storage;
  - perspectiva laboral prepara cada actor con el contexto autenticado requerido y comprueba cero argumentos de entrada sin confundirlos con columnas de salida.
- Se preservaron las reglas de negocio, RLS, RPC y migraciones existentes; los ajustes de base de datos de este registro afectan únicamente a pruebas.

## Evidencia local

| Superficie | Resultado |
| --- | --- |
| Mobile TypeScript | aprobado |
| Mobile ESLint | aprobado, 0 errores y 0 advertencias |
| Mobile Jest | 59 suites, 398 pruebas aprobadas |
| Admin TypeScript | aprobado |
| Admin ESLint | aprobado |
| Admin Vitest | 4 archivos, 13 pruebas aprobadas |
| Admin build de producción | aprobado con valores de entorno locales no secretos |
| Reconstrucción Supabase local | 24 migraciones aplicadas desde una base vacía |
| pgTAP | 21 archivos, 1.029 pruebas aprobadas |
| Lint de esquemas `public,private` | sin errores |
| APK ARM64 local previo al punto de control | compilación aprobada; prueba física pendiente |

## Límites de la evidencia

- No se ejecutaron los 30 casos E2E y 8 negativos en Android físico.
- No se aplicaron cambios ni se ejecutaron pruebas contra el proyecto Supabase remoto.
- Los avisos deprecados de `auth.email.enable_signup` y `auth.sms.enable_signup` pertenecen a la configuración local de Supabase y deben actualizarse en una tarea separada antes de Supabase CLI v4.
- Los datos legales todavía no definidos continúan siendo un bloqueador de publicación, no de este punto de control técnico.
