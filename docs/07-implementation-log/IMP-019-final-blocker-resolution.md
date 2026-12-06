# IMP-019 — Resolución final de bloqueadores

**Fecha:** 2026-11-16
**Rama:** `polish/final-mobile-ui`
**Estado:** VALIDACIÓN AUTOMATIZADA COMPLETA / E2E ANDROID FÍSICO DIFERIDO

## Alcance

Este pase cierra bloqueadores concretos del audit final sin agregar funcionalidades ni cambiar contratos de negocio, migraciones, RLS o RPC.

## Cambios

- Inicio autenticado muestra el componente canónico `MascotImage` como elemento de marca contenido, sin alterar autenticación ni navegación.
- La documentación histórica se alinea con la regla congelada de MOD-13: vigencia de certificación de 12 meses calendario desde la aprobación. El flujo futuro de renovación y el proveedor de pago permanecen diferidos.
- `.easignore` conserva los archivos requeridos por la aplicación y excluye artefactos temporales, documentación generada y worktrees.
- `apps/mobile/eas.json` se confirma como configuración completa del proyecto Expo; el `eas.json` raíz queda clasificado como duplicado obsoleto pendiente de autorización para eliminarlo.
- El panel actualiza Next.js de `16.3.5` a `16.4.6`, `sharp` a `0.35.5` y `source-map-js` a `1.2.2` mediante resolución compatible, eliminando vulnerabilidades de producción confirmadas.

## Validación

| Control | Resultado |
|---|---|
| Mobile `npm ci --include=dev` | PASS |
| Mobile TypeScript / ESLint | PASS |
| Mobile Jest | PASS; 18 suites / 180 pruebas |
| Expo dependencies / Doctor | PASS; dependencias alineadas / 21 de 21 |
| Expo export web | PASS |
| Admin TypeScript / ESLint | PASS |
| Admin Vitest | PASS; 3 archivos / 10 pruebas |
| Admin build | PASS; Next.js 16.4.6 |
| Admin audit producción | PASS; 0 vulnerabilidades |
| Migraciones vinculadas | PASS; sincronizadas hasta `20261026010000` |
| Lint vinculado `public,private` | PASS; `No schema errors found` |
| pgTAP vinculado | UNVERIFIED; el runner `--linked` requiere Docker local |

## Pendiente del propietario

La validación del APK en un dispositivo Android físico sigue siendo obligatoria para confirmar el flujo de perfil profesional, la composición del Inicio, pickers nativos, GPS, teclado y recorridos E2E multiusuario.
