# IMP-038 — Modal de filtros y categorías visuales de Explorar

- Fecha: 2026-11-22
- Módulo: `MOD-04`
- Requisitos: `RF-033`, `RF-037`, `RNF-024`, `RNF-025`
- Base de datos: sin cambios

## Cambios

- El panel de filtros integrado en la pantalla fue reemplazado por un modal responsive: hoja inferior en teléfono y diálogo centrado en superficies amplias.
- El modal contiene encabezado, cierre explícito, fondo descartable, desplazamiento independiente, soporte de teclado, secciones con iconos y acciones persistentes para limpiar o ver resultados.
- Abrir el modal no desplaza categorías ni resultados. Aplicar o limpiar conserva la validación y búsqueda existentes.
- El carrusel muestra solo Electricidad, Plomería, Carpintería, Construcción y Limpieza porque son las categorías con banner aprobado.
- Se eliminó la tarjeta visual de respaldo. No se eliminaron categorías ni datos de PostgreSQL.

## Validación

- TypeScript: aprobado (`npx tsc --noEmit`).
- ESLint de los archivos modificados: aprobado sin errores ni advertencias.
- Jest: 49 suites y 335 pruebas aprobadas; incluye cuatro pruebas del modal y carrusel.
- `git diff --check`: aprobado.
- APK local ARM64: compilado y firmado correctamente; verificación visual en dispositivo pendiente del usuario.
