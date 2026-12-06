# IMP-043 — Mapa interactivo de trabajadores

- Fecha: 2026-11-23
- Módulo: `MOD-04`
- Requisitos: `RF-034`, `RF-038`, `RF-042`, `RNF-021..RNF-027`
- Migración: `20261123010000_marketplace_map_points.sql`
- Pruebas: `TEST-112`, `TEST-113`

## Implementación

- Integración nativa de Google Maps en Explorar mediante la clave Android restringida y `react-native-maps`.
- Mapa responsive de la página actual, ajuste automático de cámara y marcadores interactivos.
- Al seleccionar un marcador se muestra una tarjeta compacta con avatar autorizado, nombre minimizado, verificación, oficio, servicio, zona, precio y acceso al perfil.
- `private.approximate_worker_location` deriva un punto público estable sobre una cuadrícula cercana a 2 km; el punto privado permanece únicamente en PostgreSQL.
- `get_marketplace_worker_map_points(uuid[])` acepta como máximo 20 ids, vuelve a comprobar elegibilidad y devuelve solo `worker_id`, latitud y longitud aproximadas.
- La implementación web conserva un estado informativo sin intentar cargar el SDK nativo de Android.

## Validación

- La RPC remota devolvió 12/12 puntos para los trabajadores ficticios aprobados.
- La separación observada entre la base privada y el punto público fue de 336 a 1364 metros en los datos de demostración.
- TypeScript y ESLint: aprobados.
- Jest: 4 suites y 14 pruebas aprobadas.
- APK local de lanzamiento ARM64: compilado correctamente con JDK 17 y CMake 3.31.6.
- Verificación del APK: firma v2 válida, paquete `com.contratamebo.app`, SDK mínimo 24, SDK objetivo 36, arquitectura `arm64-v8a` y metadato de Google Maps presente.
- Revisión visual e interacción táctil en un dispositivo Android físico: pendiente de la instalación manual del APK.
