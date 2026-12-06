# IMP-018 — Adopción nativa de la dirección visual Lovable

**Fecha:** 2026-11-04
**Alcance:** presentación móvil transversal de `MOD-01..MOD-13`
**Referencia:** `UI-03 — Oficio local, confianza visible`
**Estado:** implementación completa; validación automatizada y revisión Android indicadas abajo

## Objetivo

Trasladar manualmente a React Native la dirección visual aprobada en el prototipo independiente de Lovable, logrando una interfaz más propia, organizada y vinculada al contexto de Contrátame!, sin introducir código web del prototipo ni modificar comportamiento funcional.

## Cambios principales

- Se reemplazó el fondo gris azulado por papel cálido y se ajustaron tinta, azul, verde, ocre, bordes y superficies a la paleta aprobada.
- La escala tipográfica usa encabezados firmes con fallback condensado nativo, cuerpo legible y overlines funcionales.
- Cabeceras autenticadas, navegación, botones, campos, secciones, estados e iconografía comparten ahora radios moderados y jerarquía más compacta.
- Inicio, Explorar, Perfil público y Mi perfil adoptaron la composición principal de UI-03.
- Solicitudes, cotizaciones, bookings, reseñas, chat, notificaciones, favoritos, reportes, certificación y superficies profesionales pasaron de pilas de tarjetas a listas y secciones abiertas con divisores.
- El slideshow fotográfico actual de inicio de sesión se conservó sin cambios, por decisión explícita de producto.

## Contratos preservados

- Sin cambios en entidades, SQL, migraciones, RLS, RPC o servicios Supabase motivados por este pase.
- Sin cambios en estados, permisos, privacidad, navegación funcional, autenticación ni reglas de negocio.
- Sin integración del código web generado por Lovable y sin datos ficticios nuevos en producción.
- Los estados de carga, vacío, error y deshabilitado existentes mantienen su comportamiento.

## Validación

- TypeScript (`npx tsc --noEmit`): PASS.
- ESLint (`npm run lint`): PASS.
- Jest (`npm test -- --runInBand --cacheDirectory .jest-cache`): PASS, 18 suites / 180 pruebas. El directorio temporal se eliminó después de la ejecución.
- Expo Doctor (`npx expo-doctor`): PASS, 21/21.
- Dependencias Expo (`npx expo install --check`): PASS; dependencias alineadas según el mapa local disponible.
- Export web (`npx expo export --platform web`): PASS.
- `git diff --check`: PASS.

La validación automatizada y el export web no sustituyen una revisión visual manual en Android. El smoke visual autenticado en 360 × 800, 390 × 844 y 412 × 915 se mantiene como comprobación manual previa al APK final.
