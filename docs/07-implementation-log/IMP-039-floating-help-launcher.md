# IMP-039 — Acceso flotante al Centro de ayuda

- Fecha: 2026-11-22
- Módulo: `MOD-14`
- Requisito: `RF-171`
- Base de datos: sin cambios

## Decisión de interacción

El acceso de ayuda se coloca como ilustración flotante transparente por encima de la barra inferior. No se agrega una sexta pestaña porque reduciría el área táctil y la legibilidad de los cinco destinos principales. El botón no reemplaza ni cubre «Mi perfil» y el contenido desplazable reserva espacio inferior para que la última acción pueda quedar por encima del lanzador.

## Implementación

- Recurso transparente `contratame-bear-help-v1.png`: mascota saludando, guía con signo de interrogación y texto «¿Necesitas ayuda?».
- `HelpLauncher`: ilustración transparente de 88 px, sin círculo, borde ni sombra de fondo; conserva estado presionado y etiqueta accesible.
- `MarketplaceNav`: mantiene el `tablist` de cinco destinos y monta el acceso de ayuda fuera de ese rol.
- Destino: Centro de ayuda real `/(app)/help`; no simula chat ni agente de IA.

## Validación

- TypeScript (`npx tsc --noEmit`): aprobado.
- ESLint sobre los componentes y la prueba modificados: aprobado sin errores.
- Prueba de `HelpLauncher`: 1 suite y 1 prueba aprobadas.
- Suite móvil completa: 49 suites y 335 pruebas aprobadas; una prueba preexistente de `MarketplaceFilters` agotó el límite de 5 segundos durante la ejecución conjunta. Repetida de forma aislada, aprobó sus 2 pruebas (la primera en 4,995 segundos), por lo que se registra como sensibilidad de tiempo del entorno y no como regresión del acceso de ayuda.
- `git diff --check`: aprobado; únicamente se notificó la conversión esperada de LF a CRLF en un archivo de documentación.
- APK local arm64 de release: compilado correctamente con JDK 17, CMake 3.31.12, SDK/target 36 y `assembleRelease`.
- Firma APK Signature Scheme v2: verificada. El APK de revisión conserva la clave local de depuración del proyecto; no es una firma de publicación para Play Store.
- Revisión manual en dispositivo Android: pendiente.
