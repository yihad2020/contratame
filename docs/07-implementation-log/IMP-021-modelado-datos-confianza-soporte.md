# IMP-021 - Modelado de datos, confianza y soporte

**Fecha:** 2026-11-16
**Rama:** `polish/final-mobile-ui`
**Estado:** DOCUMENTACIÓN COMPLETA / PROPUESTAS NO IMPLEMENTADAS

## Objetivo

Preparar un entregable académico en español que represente el esquema PostgreSQL vigente mediante diagramas de clases, resuma integridad y privacidad, y evalúe el soporte actual para reputación, reportes, fraude, ayuda y FAQs.

## Evidencia revisada

- Migraciones `20260910010000` a `20261026010000`.
- Esquema lógico y modelo conceptual bajo `docs/03-database/`.
- Requisitos y módulos `MOD-09` y `MOD-12`.
- Contratos vigentes de reseñas, moderación, auditoría y certificación.

## Artefactos

- Revisión del modelo actual y propuesta futura en Markdown.
- Diagrama Mermaid del esquema implementado.
- Diagrama Mermaid conceptual de confianza, soporte y ayuda.
- PDF A4 horizontal de 11 páginas listo para revisión e impresión.
- Generador reproducible del PDF en `scripts/generate_data_model_pdf.py`.

## Resultado del análisis

El modelo vigente contiene 22 tablas públicas. Ya garantiza reseñas verificadas por una contratación completada, denuncias por fraude/estafa y conducta insegura, moderación administrativa y auditoría. Las brechas documentadas son calificación multidimensional, respuesta del profesional, evidencia privada, casos de soporte, mensajería de soporte y centro de ayuda/FAQ administrable.

Las entidades adicionales se presentan como propuestas y no como parte del esquema actual. No se crearon migraciones, tablas, RPC, políticas RLS ni cambios en aplicaciones.

## Validación

- PDF generado correctamente con ReportLab.
- 11 páginas A4 horizontales.
- 13.552 caracteres de texto extraíble.
- Todas las páginas renderizadas a PNG y revisadas visualmente.
- Sin texto cortado, superposiciones, diagramas ilegibles ni defectos de maquetación observados.
