# IMP-059 — Estadísticas administrativas de la plataforma

**Fecha:** 2026-12-16  
**Módulo:** `MOD-16`  
**Requisitos:** `RF-196..RF-201`, `RNF-114..RNF-118`

## Implementación

- Se agregó una RPC administrativa que calcula agregados desde las tablas canónicas.
- Se incorporaron las tres métricas solicitadas por tutoría y seis perspectivas complementarias del flujo del servicio.
- Se rediseñó el inicio administrativo como resumen operativo, manteniendo visibles las acciones de aprobación.
- Se agregaron series semanales, rankings de zonas/categorías y distribución por estado sin biblioteca gráfica adicional.
- Se añadió validación estricta de la respuesta para evitar cifras parciales o engañosas.
- Se preservó la privacidad: no se consultan coordenadas exactas ni se devuelven identidades.

## Archivos principales

- `supabase/migrations/20261216010000_admin_platform_statistics.sql`
- `supabase/tests/database/admin_platform_statistics.test.sql`
- `apps/admin/src/lib/analytics.ts`
- `apps/admin/src/app/(protected)/page.tsx`

## Validación

- Reset local aplicó las 29 migraciones, incluida `20261216010000_admin_platform_statistics.sql`.
- pgTAP: 27 archivos y 1.159 aserciones aprobadas.
- Panel administrativo: TypeScript y ESLint sin errores; 5 suites y 16 pruebas Vitest aprobadas desde la rama limpia de despliegue.
- Build de producción de Next.js completado correctamente.
- `git diff --check` no detectó errores de espacios en los cambios.
- El lint local no reportó problemas en funciones del proyecto; conserva diagnósticos internos conocidos de la extensión PostGIS instalada por Supabase.
