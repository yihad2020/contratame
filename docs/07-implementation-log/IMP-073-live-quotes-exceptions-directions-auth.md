# IMP-073 — Cotizaciones en vivo, incidentes, cómo llegar y acceso seguro

## Trazabilidad

- Módulos: `MOD-01`, `MOD-06`, `MOD-07`, `MOD-08`, `MOD-10`, `MOD-11`, `MOD-14` y `MOD-17`.
- Origen: hallazgos de prioridad media de la revisión de la app, solicitados por el responsable el 25 de diciembre de 2026.
- Migración: `20261225030000_booking_exception_gaps.sql`. Reemplaza dos funciones; no edita migraciones anteriores ni modifica filas.
- Estado: la migración `20261225030000` y la función `dispatch-push-notification` están desplegadas en `contratame-dev` (25 de diciembre de 2026). La prueba en un teléfono Android y la consola en un navegador con datos siguen pendientes.

## Qué cambia

1. **Cotizaciones en vivo.** El detalle de la solicitud se actualiza al volver a la pantalla, al regresar a la app y cuando llega una cotización, aceptación o cancelación. Un formulario de cotización abierto no se pierde.
2. **Notificaciones push.** Se envían también por cancelación, reprogramación, inasistencia, disputa y decisiones administrativas. Al tocarlas se abre la contratación.
3. **Incidentes.** Administración puede confirmar una inasistencia reportada antes de que la contratación se cancelara. En la app, un caso abierto por la contraparte ya no oculta los botones propios. La consola `web-platform` incorpora la sección Incidentes.
4. **Cómo llegar.** El trabajador abre la ruta al lugar en su app de mapas mientras la contratación está programada, en curso o por confirmar.
5. **Mapa de la solicitud.** Tocar el mapa mueve el marcador y conserva el zoom. Solo «Mi ubicación actual» recentra la cámara.
6. **Acceso y perfil.** El bloqueo biométrico y «Dejar de recordar este dispositivo» se aplican desde el primer inicio de sesión. Los enlaces de correo solo aceptan un código PKCE. Cambiar la contraseña exige la actual. «Datos personales» tiene su propia pantalla, Cancelar descarta los cambios y los errores están en español.
7. **Chat, formularios y privacidad.** Los avisos de error del chat desaparecen al recuperarse la sincronización, y esta retoma desde el último mensaje anterior al fallo. Los formularios de contratación y filtros suben con el teclado. El texto de retención describe lo que ocurre: no hay eliminación automática por plazo y los pedidos se atienden por soporte.

## Decisiones

- La actualización en vivo escucha las notificaciones propias, ya publicadas con RLS por dueño. No se publicaron `quotes` ni `service_requests`, ni se ampliaron permisos.
- Confirmar una inasistencia sobre una contratación ya cancelada solo cierra el caso: conserva quién canceló, cuándo, por qué y el historial. Si la contratación empezó o terminó, la confirmación se rechaza con `55000`.
- `get_my_booking_operations` agrega `reported_by_me` a cada caso, sin identificadores de perfiles.
- El verificador PKCE se guarda cifrado aunque no se active «Recordar acceso», porque Android puede cerrar la app mientras se lee el correo. El enlace debe abrirse en el teléfono que lo pidió.
- La contraseña actual se comprueba con un cliente separado en memoria. Es un control de la app; exigirla también en el servidor es un ajuste de Supabase Auth que no se modificó.
- La versión de los documentos legales sigue en `2026-12-19`. Una versión nueva requiere registrarla en la base de datos y obliga a aceptarla de nuevo.

## Límites

- Los correos enviados antes de este cambio, con el formato anterior, no abren sesión: hay que pedir uno nuevo o ingresar con la contraseña.
- Si la contraparte cancela antes de que se reporte la inasistencia, ya no se puede reportar; sí se puede abrir una disputa.

## Verificación

- pgTAP local tras `supabase db reset`: 33 archivos y 1473 pruebas correctas; 33 son de `booking_exception_gaps.test.sql`.
- `supabase db lint`: sin errores en `public` y `private`.
- Jest: 94 suites y 705 pruebas correctas. TypeScript, ESLint, `git diff --check` y exportación Android de prueba: correctos.
- `web-platform`: TypeScript, ESLint, 19 pruebas y compilación de producción correctos.
- Enlaces PKCE contra Supabase Auth local: confirmación y recuperación abren sesión con el código, otro dispositivo es rechazado y la contraseña actual incorrecta no permite el cambio.
- No probado: entrega real de push, teléfono Android ni la consola en un navegador con datos.
