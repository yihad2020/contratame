# IMP-033 — Saludo del oso en el inicio de sesión

- Fecha: 2026-11-21
- Módulos: `MOD-01` (inicio de sesión)
- Pruebas: `src/modules/auth/__tests__/sign-in-screen.test.tsx`, `src/components/brand/__tests__/WelcomeBearHeader.test.tsx`

## Cambios

- Se quitó la cápsula blanca con el logotipo sobre la tarjeta de inicio de sesión (`AuthGlassScreen` acepta `showLogo`, por defecto `true`; registro y desbloqueo biométrico no cambian).
- La tarjeta abre con `WelcomeBearHeader`: el oso de la marca saludando, con un globo de diálogo «¡Bienvenido de nuevo!». Se eliminó el texto «TALENTO CERCA DE TI» de la tarjeta y se mantiene «Inicia sesión para continuar.».
- Tipografía del logotipo: Montserrat Black (SIL OFL 1.1, `assets/fonts/Montserrat-Black.ttf` con su licencia), cargada con `expo-font`; mientras carga se usa la fuente condensada del tema. Colores tomados del logotipo: azul `#003274` y verde `#0AA823` en los signos de exclamación.
- Nueva ilustración `assets/images/brand/contratame-bear-welcome.png` (@2x y @3x) con fondo transparente; `contratame-bear.png` se conserva.
- Se quitó la línea negra sobre «Correo electrónico»: el formulario ya no usa `FormSection plain` (su `borderTopWidth` seguía activo) sino un contenedor simple con el mismo espaciado.

## Validación

- Móvil: typecheck, lint (0 errores, 1 advertencia previa) y Jest (47 suites, 328 pruebas) pasan.
- Manual: vista previa web (`expo export -p web`) a 390, 360 y 320 px de ancho; el texto del globo se reduce en pantallas angostas sin cortarse. APK pendiente (la genera Codex).
