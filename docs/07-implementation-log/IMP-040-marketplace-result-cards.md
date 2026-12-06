# IMP-040 — Tarjetas gráficas de trabajadores en Explorar

- Fecha: 2026-11-22
- Módulo: `MOD-04`
- Requisitos: `RF-038`, `RF-040`, `RNF-024..RNF-026`
- Prueba: `TEST-110`
- Base de datos: sin cambios

## Implementación

- Cada resultado usa una tarjeta nativa blanca con borde, sombra moderada y acento azul marino.
- La cabecera muestra foto autorizada o iniciales, nombre minimizado, verificación gratuita derivada de aprobación, oficio y ubicación pública.
- La descripción se limita a dos líneas; experiencia y precio se organizan por separado y la acción «Ver perfil» ocupa un área táctil clara.
- La composición usa iconografía del sistema y se adapta al ancho disponible sin agregar datos ficticios.
- No se modificaron búsqueda, filtros, RPC, paginación, rutas ni Supabase.

## Validación

- TypeScript: aprobado.
- ESLint de los archivos modificados: aprobado sin errores.
- Jest MOD-04: 2 suites y 11 pruebas aprobadas, incluida la presentación e interacción de la tarjeta.
- APK local arm64 de release: compilado correctamente con JDK 17, CMake 3.31.12 y target SDK 36; firma v2 verificada.
- Revisión visual en dispositivo: pendiente.
