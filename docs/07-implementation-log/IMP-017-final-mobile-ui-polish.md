# IMP-017 — Pulido final de UI/UX móvil

**Fecha:** 2026-10-26
**Rama:** `polish/final-mobile-ui`
**Alcance:** presentación móvil transversal de `MOD-01..MOD-13`
**Estado:** implementación y validación automatizada completas; revisión Android autenticada diferida

## Objetivo

Preparar la aplicación Android para la presentación final con una experiencia coherente, nativa y claramente identificable como Contrátame, sin modificar arquitectura, reglas de negocio, contratos Supabase ni modelos congelados.

## Cambios principales

- Se compactaron cabeceras y se refinó la barra inferior de cinco destinos con estado seleccionado, safe area, etiquetas e iconos consistentes.
- Se amplió el sistema de iconos con calendario, certificación, pago, favoritos y estrellas, evitando caracteres Unicode como controles.
- Se usa `@react-native-community/datetimepicker 9.1.0` para los diálogos nativos de fecha y hora en Android. La implementación abre `DateTimePickerAndroid.open()` y evita la ruta nativa inestable que había provocado un cierre al abrir el perfil profesional.
- Solicitud de servicio, vigencia/aceptación de cotización y disponibilidad profesional usan controles nativos; web usa entradas nativas del navegador. Los servicios continúan recibiendo exactamente `YYYY-MM-DD` y `HH:MM`.
- Mi perfil pasó de una pila de botones a grupos de navegación de cuenta, actividad y capacidad profesional; la edición personal se muestra solo cuando el usuario la solicita.
- Perfil público usa acciones contextuales de favorito/reporte, verificación semántica, metadatos compactos y un CTA principal de solicitud.
- Booking muestra el avance `Programado → En progreso → Esperando confirmación → Completado` como progreso visual y deja de exponer coordenadas crudas.
- Solicitudes usan tono informativo para estados transaccionales; reseñas usan símbolos de estrella; certificación muestra precio, vigencia y proceso manual con iconografía específica.
- Campos de texto agregan foco visible y se mantienen etiquetas, errores, estados deshabilitados y objetivos táctiles accesibles.

## Contratos preservados

- Sin cambios en SQL, migraciones, RLS, RPC, servicios Supabase o entidades.
- Sin cambios en métodos de autenticación, estado de cuenta, aprobación, certificación o ciclos de solicitud/cotización/booking.
- Sin datos ficticios, reglas nuevas ni exposición adicional de ubicación.
- La zona horaria y validación definitiva de scheduling permanecen en los contratos existentes.

## Validación

- TypeScript (`npx tsc --noEmit`): PASS.
- ESLint (`npm run lint`): PASS.
- Jest (`npm test -- --runInBand`): PASS, 18 suites / 180 pruebas.
- Expo Doctor: PASS, 21/21.
- Dependencias Expo (`npx expo install --check`): PASS.
- Export web (`npx expo export --platform web`): PASS.

El export y la revisión de código no sustituyen la comprobación manual del APK. La revisión Android con sesión autenticada, teclado, pickers nativos y tamaños 360 × 800, 390 × 844 y 412 × 915 queda diferida para el smoke test del APK.
