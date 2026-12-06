# Contrátame! — Plan de pruebas de MOD-09

**Casos:** `TEST-260..TEST-299`  
**Implementación:** `IMP-011`  
**Estado:** Validación automatizada local aprobada; manual Android/Supabase real diferida

## 1. Estrategia

- pgTAP: entidad, contratos, RLS/grants, actor, estados, rating, unicidad, inmutabilidad, privacidad, reputación, elegibilidad, paginación, notificación y rollback.
- Jest: rating, comentario, payload, agregado, orden, CTA, read-only, vacío y errores.
- Regresión: nueve suites pgTAP y aplicación móvil completa.

## 2. Casos

| IDs | Cobertura |
|---|---|
| `TEST-260..263` | Entidad congelada, FK/unique/check, RLS y contratos endurecidos. |
| `TEST-264..268` | Anónimo, no confirmado, suspendido, worker y cliente ajeno bloqueados. |
| `TEST-269..272` | `scheduled`, `in_progress`, `completion_pending` rechazados y `completed` aceptado. |
| `TEST-273..275` | Rating inferior/superior rechazado, válido aceptado. |
| `TEST-276..278` | Actor/worker derivados, comentario normalizado y payload estrecho. |
| `TEST-279..282` | Duplicado/concurrencia, exactamente uno e inmutabilidad. |
| `TEST-283..285` | Lectura cliente/worker y tercero bloqueado. |
| `TEST-286..289` | Promedio, conteo, neutral sin reviews y orden/paginación. |
| `TEST-290..293` | Allowlist pública, sin contacto/booking/ubicación y elegibilidad MOD-05. |
| `TEST-294..296` | Notificación, atomicidad y regresión MOD-01..08. |
| `TEST-297..299` | Validación/payload/error/CTA móvil y recorrido Android manual. |

## 3. Ejecución

```powershell
npx --yes supabase@2.118.0 db reset --local
npx --yes supabase@2.118.0 test db

Set-Location apps/mobile
npx tsc --noEmit
npm run lint
npm test -- --runInBand
npx expo-doctor
npx expo install --check
npx expo export --platform web

Set-Location ../..
git diff --check
npx --yes supabase@2.118.0 db push --dry-run
```

El último comando es solo inspección; no aplicar migraciones remotamente.

## 4. Verificación manual diferida

Android/Supabase real debe comprobar dos clientes, worker, doble toque, pérdida de red, actualización del booking, perfil público y accesibilidad del selector. Si no se ejecuta, no se registra como PASS.

## 5. Resultados

| Control | Resultado |
|---|---|
| Reset local | PASS; aplicó MOD-01 a MOD-09. |
| pgTAP | PASS: **9 archivos / 537 aserciones**; MOD-09 **60/60**. |
| Lint PostgreSQL `public,private` | PASS; sin errores. |
| TypeScript | PASS. |
| ESLint | PASS. |
| Jest | PASS: **11 suites / 130 pruebas**, sin snapshots. |
| Expo Doctor | PASS: **21/21**. |
| Dependencias Expo | PASS; alineadas. |
| Export web | PASS. |
| `git diff --check` | PASS. |
| `db push --dry-run` | PASS; aplicaría solo `20261001020000_mod09_reviews.sql`; no se desplegó. |
| Android/Supabase real | No ejecutado; diferido. |

## Ampliación IMP-027

| ID | Caso | Requisito | Tipo |
|---|---|---|---|
| `TEST-530..TEST-535` | Columna, default `false`, sin sobrecarga antigua, privilegios de helpers. | `RF-142` | pgTAP |
| `TEST-536..TEST-539` | Reseña con nombre, duplicado rechazado, elección nula rechazada, reseña anónima. | `RF-141` | pgTAP |
| `TEST-540..TEST-545` | «Carla V.», «Usuario anónimo», sin campos de identidad, sin nombre en la anónima, 6 claves exactas, agregado incluye anónimas. | `RF-143`, `RNF-089` | pgTAP negativo |
| `TEST-546..TEST-551` | Trabajador sin reseña anónima ni destino al booking; autor la ve; trabajador no usa contrato admin. | `RF-144`, `RF-145` | pgTAP negativo |
| `TEST-552..TEST-553` | Administrador resuelve identidad para moderación. | `RF-145` | pgTAP |
| `TEST-554..TEST-556` | Parámetros, opciones, defensa «Usuario anónimo» y `ReviewCard`. | `RF-141`, `RNF-089` | Jest |

Archivo: `supabase/tests/database/review_identity_choice.test.sql` (24 aserciones). Se actualizaron las firmas en `mod09`, `mod10` y `mod11`. **No ejecutado.**
