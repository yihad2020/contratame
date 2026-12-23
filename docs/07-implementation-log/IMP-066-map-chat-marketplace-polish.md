# IMP-066 — Mapa, tarjetas del marketplace y contraste del chat

## Trazabilidad

- Módulos: `MOD-04` y `MOD-10`.
- Alcance: experiencia móvil Android; no modifica base de datos, RLS, RPC ni reglas de negocio.
- Objetivo: corregir la carga visual del mapa, compactar la información de las tarjetas y asegurar contraste claro en la conversación.

## Implementación

1. El mapa Android usa el tipo estándar y muestra un estado blanco de carga hasta recibir `onMapLoaded`. La restricción de la clave de Google Maps fue ampliada en Google Cloud para el paquete y el certificado de la firma release vigentes, conservando la firma anterior para compatibilidad.
2. La etiqueta de categoría y el título del servicio se separaron. La categoría y la experiencia usan cápsulas compactas, con color, borde y tamaño coherentes con el sistema visual.
3. La pantalla de conversación fija fondo blanco en el contenedor y en la lista, preservando burbujas, avatares y compositor.

## Seguridad y privacidad

- No se agregaron credenciales, claves privadas ni `service_role` al código.
- El mapa sigue consumiendo únicamente ubicaciones públicas aproximadas.
- No se alteraron autorizaciones, sesiones, contratos de datos ni políticas de Supabase.

## Validación

- TypeScript: aprobado.
- ESLint enfocado: aprobado sin errores ni advertencias.
- Jest enfocado: 3 suites, 4 pruebas aprobadas.
- La comprobación visual definitiva del mapa requiere instalar la APK release en Android y esperar la propagación de la restricción de Google Cloud.
