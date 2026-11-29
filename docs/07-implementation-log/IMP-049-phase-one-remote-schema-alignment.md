# IMP-049 — Alineación del esquema remoto de fase 1

**Fecha:** 2026-11-29  
**Módulos:** transversal; énfasis en `MOD-01`  
**Requisitos:** `RF-158`, `RNF-093`  
**Migración desplegada:** `20261122010000_context_profile_avatars.sql`

## Objetivo

Alinear de forma conservadora el historial de migraciones del repositorio con el proyecto Supabase vinculado y desplegar el único contrato que realmente faltaba, sin modificar datos de usuarios ni ejecutar fixtures sobre el entorno remoto.

## Diagnóstico previo

- El proyecto vinculado `contratame-dev` aparece etiquetado como `production` por Supabase CLI.
- Las migraciones remotas estaban registradas únicamente hasta `20261026010000`.
- La inspección de solo lectura del esquema demostró que ocho migraciones posteriores ya estaban materializadas, aunque no figuraban en `supabase_migrations.schema_migrations`.
- `20261122010000_context_profile_avatars.sql` era la única migración cuyo contrato no existía en remoto.

## Ejecución controlada

1. Se registraron como aplicadas, sin volver a ejecutar SQL, las ocho migraciones ya presentes: `20261120010000`, `20261121010000`, `20261121020000`, `20261121030000`, `20261121040000`, `20261121050000`, `20261121060000` y `20261123010000`.
2. Un dry-run con `--include-all` confirmó que el despliegue contenía exclusivamente `20261122010000_context_profile_avatars.sql`, sin semillas ni roles.
3. Se aplicó esa única migración aditiva. Crea o reemplaza la guarda privada de lectura de avatares y la RPC contextual; no elimina tablas, columnas ni datos.

## Validación

- Historial final: las 24 migraciones locales coinciden con las 24 versiones remotas.
- El volcado remoto de solo lectura contiene `public.get_context_avatar_paths(text, uuid[])` y `private.can_read_avatar_object(text)`.
- `get_context_avatar_paths` permanece revocada para `PUBLIC` y habilitada para `authenticated`.
- La suite local reproducible ya había aprobado 22 archivos y 1042 pruebas pgTAP, incluidas 13 aserciones específicas del contrato contextual.
- No se ejecutaron pgTAP, fixtures ni mutaciones de datos contra el entorno remoto.
- La verificación funcional en Android físico permanece diferida para la fase final, por decisión del proyecto.

## Resultado

El esquema remoto y el repositorio vuelven a compartir el mismo historial. Los avatares de contraparte cuentan con su contrato remoto y con autorización cerrada por contexto; no se introdujeron secretos ni reglas de negocio nuevas.
