# IMP-052 — Preflight de publicación y firma Android segura

**Fecha:** 2026-11-29  
**Alcance:** preparación de publicación sin APK final ni dispositivo  
**Módulos:** transversal; configuración Android y control de calidad  
**Requisitos:** controles de seguridad, mantenibilidad y reproducibilidad vigentes; no agrega funcionalidad

## Problema identificado

El tipo `release` de Android utilizaba `signingConfigs.debug`. Esa configuración permite generar artefactos de demostración, pero la clave debug es pública y no debe identificar una versión distribuible.

## Cambios

- El build `release` ya no usa la firma debug.
- El plugin versionado `withReleaseSigning` reaplica la política después de cada `expo prebuild`, porque el directorio nativo generado está excluido del repositorio.
- Gradle carga credenciales de publicación únicamente desde propiedades locales, variables de entorno o `apps/mobile/android/release-signing.properties` ignorado por Git.
- Sin credenciales, Gradle puede generar un artefacto release sin firmar para verificación local; no se confunde con el APK final distribuible.
- Se agregó `apps/mobile/release-signing.properties.example` con nombres de propiedades, sin claves ni contraseñas reales; después de prebuild se copia localmente a `apps/mobile/android/release-signing.properties`.
- `.gitignore` excluye el archivo local y formatos comunes de material criptográfico.
- `scripts/release-preflight.ps1` ejecuta integridad Git, controles de firma y secretos, validaciones mobile/admin y, opcionalmente, pgTAP y lint de esquema.
- La opción `-RequireSigning` convierte la ausencia de credenciales locales en un error para el cierre final.

## Uso

Preflight sin dispositivo ni firma final:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/release-preflight.ps1
```

Con base de datos local ya iniciada:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/release-preflight.ps1 -IncludeDatabase
```

Cierre final firmado:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/release-preflight.ps1 -IncludeDatabase -RequireSigning
```

## Validación

| Control | Resultado |
| --- | --- |
| Preflight sin base de datos ni firma | aprobado |
| Plugin Expo de firma | transformación e idempotencia aprobadas; falla de forma cerrada ante cambios de plantilla |
| Mobile TypeScript / ESLint | aprobados |
| Mobile Jest | 60 suites, 401 pruebas aprobadas |
| Admin TypeScript / ESLint | aprobados |
| Admin Vitest | 4 archivos, 13 pruebas aprobadas |
| Admin build de producción | aprobado |
| Gradle `:app:signingReport` con JDK 17 | aprobado |
| Variante debug | conserva exclusivamente `debug.keystore` |
| Variante release sin credenciales locales | `Config: null`; no usa ni expone la firma debug |
| Archivos criptográficos versionados | ninguno |

## Límites

- No se creó, almacenó ni versionó una clave de publicación.
- No se construyó el APK final.
- La configuración no sustituye la custodia y respaldo seguro de la clave.
- Android físico, información legal y aprobación de publicación siguen pendientes.
