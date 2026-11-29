# IMP-050 — Endurecimiento de confiabilidad de fase 4

**Fecha:** 2026-11-29  
**Alcance:** transversal — móvil, panel administrativo, configuración Expo/Supabase y dependencias  
**Módulos:** `MOD-01`, `MOD-04`, `MOD-06`, `MOD-08`, `MOD-10`, `MOD-12`, `MOD-14`  
**Requisitos:** `RF-164`, `RNF-093`, `RNF-094`

## Objetivo

Reducir riesgos de publicación sin rediseñar flujos ni usar emulador: reforzar paginación y recuperación ante fallos, accesibilidad de estados interactivos, compatibilidad del SDK, configuración reproducible, aislamiento de datos de demostración y controles de seguridad del repositorio.

## Cambios

- «Mis consultas» ahora pagina de 20 en 20, elimina duplicados por `ticket_id`, conserva orden descendente y separa el error inicial del error al cargar páginas posteriores.
- «Mis reportes» invalida respuestas asíncronas al desmontarse y conserva los reportes existentes cuando falla una página posterior, ofreciendo reintento específico.
- Botones ocupados conservan un nombre accesible y exponen estados `busy`/`disabled`; filtros, búsqueda, solicitudes, trabajos y chat agregan roles o nombres explícitos en controles y estados de progreso.
- `app.config.js` utiliza el `config` resuelto por Expo y agrega únicamente la configuración dinámica de Google Maps, evitando divergencia con `app.json`.
- Se alinearon ocho paquetes con los parches esperados de Expo SDK 57.
- Se fijó `decode-uri-component` 0.5.1 mediante `overrides`, eliminando los avisos de severidad alta heredados por Expo Router sin cambiar el SDK.
- `supabase/config.toml` usa las claves actuales `auth.email.enabled` y `auth.sms.enabled`; desaparecen los avisos deprecados previstos para Supabase CLI v4.

## Controles de publicación

- Los 12 trabajadores ficticios permanecen aislados en `supabase/demo/seed_marketplace_workers.sql`: no forman parte de migraciones ni semillas automáticas y requieren una contraseña temporal explícita.
- Ningún `.env`, APK, almacén de claves, certificado, `google-services.json`, JWT, clave Google, clave privada o secreto Supabase está versionado.
- Auditoría de producción del panel: 0 vulnerabilidades.
- Auditoría de producción móvil: los avisos altos se resolvieron. Permanecen 3 avisos moderados en `minimatch`, dependencia interna de `@expo/fingerprint`; npm solo propone un cambio incompatible de Expo. Se acepta temporalmente como riesgo de herramienta de construcción y no se fuerza un downgrade/upgrade mayor.

## Validación

| Superficie | Resultado |
| --- | --- |
| Expo Doctor | 21/21 |
| Dependencias Expo | alineadas con SDK 57 |
| Mobile TypeScript | aprobado |
| Mobile ESLint | aprobado |
| Mobile Jest | 60 suites, 401 pruebas aprobadas |
| Export Android JS | aprobado, sin emulador |
| Admin TypeScript / ESLint | aprobados |
| Admin Vitest | 4 archivos, 13 pruebas aprobadas |
| Admin build | aprobado |
| Reconstrucción Supabase local | 24 migraciones aplicadas |
| pgTAP | 22 archivos, 1042 pruebas aprobadas |
| Lint `public,private` | sin errores |
| `git diff --check` | aprobado; avisos LF/CRLF informativos |

## Límites

- No se usó emulador, no se construyó APK y no se declaró validación Android física.
- Los datos legales y su revisión profesional continúan siendo bloqueadores de publicación separados.
- Push Android/FCM y Premium versión 2 permanecen fuera de este endurecimiento.
