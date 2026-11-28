# IMP-041 — Experiencia de búsqueda y emparejamiento

- Fecha: 2026-11-22
- Módulo: `MOD-04`
- Requisitos: `RF-033`, `RF-035`, `RNF-024..RNF-026`
- Prueba: `TEST-111`
- Base de datos: sin cambios

## Implementación

- Pantalla modal de carga para la búsqueda inicial, actualización, categoría y aplicación/limpieza de filtros; la paginación conserva su indicador local.
- Oso buscador transparente con lupa y lista de comprobación, logo oficial como recurso real y `ActivityIndicator` indeterminado nativo.
- Frases breves rotativas y una duración visual mínima de cinco segundos para que la transición pueda apreciarse, sin porcentaje, conteo ni resultado ficticio.
- Hasta tres chips muestran valores aplicados reales (categoría/búsqueda, ciudad/departamento o proximidad, día, experiencia o modalidad). Los valores ausentes y las coordenadas se omiten.
- La barra inferior queda fuera de la pantalla enfocada; al resolver o fallar la RPC se vuelve inmediatamente a Explorar.

## Validación

- TypeScript: aprobado con `tsc --noEmit`.
- ESLint: aprobado en los archivos modificados.
- Jest: 3 suites y 14 pruebas aprobadas, incluida `TEST-111` y la duración mínima de cinco segundos.
- APK local de lanzamiento para `arm64-v8a`: compilado con JDK 17, CMake 3.31.12 y SDK objetivo 36.
- Firma APK Signature Scheme v2: verificada.
- Revisión visual y temporal en dispositivo Android: pendiente.
