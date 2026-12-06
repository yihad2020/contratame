# IMP-024 — Alineación del modelo de negocio: verificación gratuita y Premium

**Fecha:** 2026-11-19
**Tipo:** documentación y decisión de arquitectura

## Cambio

Se formalizó `ADR-001`: la aprobación/verificación profesional es gratuita; Premium será una suscripción opcional de Bs 50 mensuales en la segunda versión; los pagos por trabajos y las comisiones permanecen fuera de Contrátame!.

## Impacto identificado

La aplicación y la base de datos todavía contienen el módulo histórico `certification_memberships` con precio de Bs 50 y vigencia de 12 meses. No se modificó ni eliminó en este cambio documental para evitar una migración destructiva sin su propio diseño, pruebas y plan de transición. Sus requisitos, especificación y plan de pruebas quedaron marcados como legados.

## Validación

- Revisión de coherencia en definición del proyecto, arquitectura y modelado de datos.
- Nuevo diagrama propuesto para Premium v2.
- Sin migraciones ni cambios de código en esta implementación.
