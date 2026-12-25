# IMP-070 — Mapa, ubicación y botones en Android

## Trazabilidad

- Módulos: `MOD-04` (Explorar), `MOD-02` (base del trabajador) y `MOD-06` (solicitud de servicio).
- Origen: prueba de la APK 1.2.0 (build 3) en un teléfono Android.
- Sin cambios de base de datos, RLS ni RPC.

## Causas y correcciones

1. **Mapa detenido en «Cargando ubicaciones…».** Google Maps rechaza la APK: `Authorization failure` para `com.contratamebo.app` con el certificado SHA-1 `F7:A7:62:0C:9A:88:D8:F4:68:E7:76:42:8C:E5:AB:79:FE:2D:87:F5`. En ese caso el SDK nunca emite `onMapLoaded`, y la capa de carga dependía solo de ese evento. La app ahora espera 12 segundos, avisa que el mapa no cargó y ofrece «Reintentar»; si el mapa responde después, el aviso desaparece.
2. **Error al obtener la ubicación.** Se llamaba una sola vez a `getCurrentPositionAsync` con precisión equilibrada. Sin posición por red, Android tarda unos 30 segundos y rechaza la solicitud. `lib/device-location.ts` comprueba el permiso y que la ubicación esté encendida, usa una posición reciente, luego la red (8 s), la última conocida y el GPS (12 s). Para la dirección del trabajo y la base del trabajador solo acepta posiciones recientes y precisas.
3. **Botón de ubicación deformado.** El texto de `AppButton` no podía encogerse y empujaba el ícono contra el borde. Ahora respeta el margen; en Explorar la etiqueta es «Ubicación».
4. **Radio de búsqueda cortado.** Las opciones estaban en una fila desplazable. Ahora comparten el ancho y pasan a otra línea si no caben.

## Pendiente externo

- En Google Cloud, la clave de Maps debe tener habilitado Maps SDK for Android y permitir el paquete `com.contratamebo.app` con el SHA-1 indicado. Hasta entonces el mapa mostrará el aviso. El cambio no requiere otra APK.
