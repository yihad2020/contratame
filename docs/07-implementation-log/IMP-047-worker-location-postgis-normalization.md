# IMP-047 — Normalización de ubicación PostGIS del perfil laboral

Fecha: 2026-11-27
Módulo: `MOD-02`
Requisitos: `RF-015`, `RF-018`, `RF-019`, `RNF-012`, `RNF-014`

## Problema

La zona de trabajo podía estar guardada correctamente en `worker_locations`, pero la revisión del perfil la mostraba como incompleta. El cliente solo interpretaba `private_location` cuando PostgREST la devolvía como un objeto GeoJSON. Otras representaciones válidas de PostGIS dejaban `latitude` y `longitude` en `null`, aunque la fila persistida cumpliera las restricciones de la base de datos.

## Corrección

- `parseWorkerLocationPoint()` normaliza puntos GeoJSON, GeoJSON serializado, WKT/EWKT y EWKB hexadecimal.
- La normalización conserva la validación de coordenadas finitas y los rangos de latitud/longitud; no acepta una ubicación incompleta.
- `loadWorkerDraft()` vuelve a obtener latitud y longitud del punto privado ya guardado, por lo que la sección «Zona de trabajo» puede reconocerse como completa y editarse sin reemplazar la base por error.
- No se modificaron migraciones, RLS, RPC, contratos ni reglas de privacidad.

## Validación

- Jest dirigido: 2 suites y 42 pruebas aprobadas, incluidos cinco formatos válidos y casos fuera de rango.
- TypeScript: aprobado.
- ESLint de los archivos modificados: aprobado sin errores.
- `git diff --check`: aprobado para los archivos modificados.

La comprobación final del borrador real contra Supabase permanece como prueba manual en Android.
