# IMP-034 — Tarjetas de Chat y Solicitudes según el diseño de referencia

- Fecha: 2026-11-21
- Módulos: `MOD-10` (chat), `MOD-06` (solicitudes); estilo compartido en contrataciones, favoritos, notificaciones y reportes
- Pruebas: `src/components/ui/__tests__/ListCard.test.tsx`

## Cambios

- Nuevo `src/components/ui/ListCard.tsx`: tarjeta blanca redondeada (`ListCard`, `cardSurface`), franja verde opcional, `InfoChip` azul con ícono, `MetaRow` (ícono + texto), `CardLinkFooter` (divisor, reloj + fecha y «Abrir ›»), `CardActionBar` (botón azul de ancho completo) y `ServicePhotoBanner` (foto de Santa Cruz con insignia oscura, barra amarilla e ícono del servicio).
- Chat: cada conversación es una tarjeta con franja verde si está activa, avatar, nombre en negrita, chip del servicio, estado «Activa»/«Cerrada», último mensaje y pie con fecha y «Abrir ›».
- Solicitudes: tarjeta con banner fotográfico e insignia, título, estado, «Trabajador/Cliente: …», descripción, zona, fecha y botón «Ver detalle ›». El botón «Ver mis trabajos contratados», el contador, el encabezado, el fondo y la barra inferior ya coincidían con la referencia y no se tocaron.
- Contrataciones, favoritos, notificaciones y reportes vuelven a usar la superficie de tarjeta compartida en lugar de filas planas con línea inferior.
- Nueva imagen `assets/images/home/request-banner-santa-cruz.jpg` (recorte de `bolivia-05.png`).
- Sin cambios de datos, navegación ni servicios: toda la tarjeta sigue siendo un único botón que abre el detalle.

## Validación

- Móvil: typecheck, lint (0 errores, 1 advertencia previa) y Jest (48 suites, 332 pruebas) pasan.
- Vista previa web con datos de ejemplo (arnés temporal no versionado). Falta revisar en un dispositivo.
