# IMP-069 — Registro sin encabezado, búsqueda por intención y mapa a pantalla completa

**Fecha:** 2026-12-23
**Módulos:** `MOD-01`, `MOD-04`
**Requisitos:** `RF-031..RF-042`, `RNF-021..RNF-027`
**Origen:** revisión de la APK `1.2.0` (build 3) por el responsable del proyecto.
**Base de datos:** sin migraciones ni cambios de RPC.

## Resultado implementado

### Registro

- La bienvenida de `SignUpWizard` ya no muestra el logo superior ni «Santa Cruz de la Sierra, Bolivia». La mascota queda como primer elemento. Los demás pasos, el inicio de sesión y `verify-email` no cambian.

### Búsqueda

- `search/search-text.ts`: normaliza mayúsculas, acentos, ñ, signos, plurales y género; reconoce palabras incompletas y errores leves (1 error desde 5 letras, 2 desde 7, siempre con la misma inicial).
- `search/trade-lexicon.ts`: vocabulario por oficio (nombres, objetos y necesidades). Para enseñar una palabra nueva basta agregarla a su lista.
- `search/search-engine.ts`: interpreta frases antes que palabras sueltas («llave de paso» es plomería; «llave», cerrajería), puntúa y ordena. Niveles: oficio o título exacto, necesidad relacionada, mención en descripción o nombre, oficio cercano. Dentro de cada nivel decide la distancia (tramos de 500 m), luego la coincidencia, la calificación y la experiencia.
- `search/smart-search-service.ts`: consulta `search_marketplace_workers` por categoría detectada, por texto y con una muestra general; reúne, quita repetidos y ordena en la app. El servidor sigue aplicando elegibilidad, privacidad, radio y filtros.
- Los oficios sin categoría propia (aire acondicionado, cerrajería, herrería, electrodomésticos, soporte técnico) se buscan por texto. Si nadie los ofrece, se muestra un oficio cercano cuando existe, identificado como tal.
- Explorar muestra sugerencias al escribir, el motivo de cada coincidencia relacionada, la corrección aplicada, categorías relacionadas y estados vacíos con una acción útil. La tarjeta muestra la calificación solo si hay reseñas.
- Desde Inicio, el buscador abre Explorar con el campo activo y cada categoría abre su propia lista (antes se perdía la selección).

### Mapa y radio

- Botón de pantalla completa con cierre, radio, centrado en la ubicación y tarjeta del trabajador. Al cerrar se conservan filtros, selección y encuadre. En una búsqueda por texto, el mapa se abre con «Ver en el mapa».
- Radio: 2, 5, 10, 25 km o «Sin límite», más el valor escrito en filtros (1–50 km). Filtra la lista en el servidor, dibuja el círculo y ajusta la cámara. Si no hay resultados, ofrece el siguiente radio.
- Con ubicación disponible, el orden «Recomendados» pone primero a los más cercanos. Si el permiso ya fue concedido, la ubicación se usa al entrar sin volver a preguntar; si nadie atiende ese punto, se muestra la lista general con un aviso.
- «Sin límite» conserva la regla de MOD-04: con ubicación activa, solo aparecen trabajadores cuyo radio de atención cubre al cliente.
- Los puntos siguen siendo el centro de una celda aproximada de 2 km. Los que coinciden se separan ~150 m a partir de ese punto público para poder tocarlos. Por la aproximación, un pin puede verse apenas fuera del círculo.

## Límites conocidos

- La búsqueda ordena hasta 100 filas por fuente específica y 60 de la muestra general. Con un catálogo mucho mayor convendrá trasladar la búsqueda sin acentos al servidor.
- La RPC devuelve un servicio por trabajador y consulta; un servicio secundario de la misma categoría puede no aparecer si su texto solo coincide sin acentos o con errores.
- No existe una RPC de calificaciones por lote: se consulta una por trabajador visible y se conserva cinco minutos en memoria.

## Validación ejecutada

- `npm run typecheck` y `npm run lint` (apps/mobile): PASS.
- Jest completo: 72 suites / 555 pruebas PASS.
- `expo export --platform android` (solo el paquete JavaScript, en carpeta temporal): PASS.
- `git diff --check`: PASS.
- No se ejecutó pgTAP porque no hay cambios de base de datos.

## Pendiente externo

- Compilar una APK y comprobar en Android real el mapa a pantalla completa, el círculo, los permisos de ubicación y la búsqueda con datos de `contratame-dev`.
