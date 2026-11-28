# IMP-022 — Banners fotográficos de categorías

**Fecha:** 2026-11-18
**Módulo:** `MOD-04`
**Requisitos:** `RF-037`, `RF-039`, `RNF-024`, `RNF-026`, `RNF-027`

## Objetivo

Sustituir la selección compacta de categorías de Explorar por una experiencia visual de una tarjeta por página, sin modificar el catálogo administrado, la RPC, los filtros ni la navegación protegida.

## Implementación

- Se incorporaron cinco fotografías locales para las categorías activas iniciales: Electricidad, Plomería, Carpintería, Construcción y Limpieza.
- `CategoryBannerCarousel` consume las categorías reales devueltas por `service_categories`; el `slug` selecciona únicamente el recurso visual y no crea categorías ni resultados ficticios.
- El carrusel usa desplazamiento horizontal paginado y muestra una sola categoría por ancho de contenido.
- Cada banner es un botón accesible que conserva la selección y deselección del filtro existente.
- La firma superpuesta `CONTRÁTAME! · TALENTO CERCA DE TI` se renderiza como texto nativo para conservar nitidez, contraste y lectura por plataforma.
- La categoría aplicada actualiza el encabezado de resultados a `Profesionales de <categoría>`.
- Las categorías futuras sin recurso específico reciben una superficie de marca de respaldo, sin asignarles una fotografía incorrecta.

## Fronteras preservadas

- Sin migraciones ni cambios en Supabase, RLS o contratos RPC.
- Sin cambios en elegibilidad, ordenamiento, paginación, ubicación o datos públicos.
- Sin ratings, recomendaciones ni contenido profesional inventado.
- La selección continúa basada en el identificador real de la categoría.

## Validación

- TypeScript estricto aprobado.
- ESLint aprobado para el componente y la pantalla modificados.
- Prueba de interacción del carrusel aprobada: selección y estado accesible.
- Suite móvil completa aprobada: **21 suites / 192 pruebas**.
- Exportación web aprobada con los cinco recursos incluidos.
- Exportación Android/Hermes aprobada: **1.517 módulos**, 39 recursos y bundle `.hbc` generado.
