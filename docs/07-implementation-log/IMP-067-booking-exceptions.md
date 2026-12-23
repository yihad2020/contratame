# IMP-067 — Excepciones de contratación

**Módulo:** `MOD-17`  
**Requisitos:** `RF-207..RF-218`, `RNF-127..RNF-131`  
**Migración:** `20261223010000_booking_exceptions.sql`

## Implementación

- Cancelación terminal de bookings programados con motivo, actor, auditoría y notificación.
- Propuesta, aceptación, rechazo y retiro de reprogramación, conservando historial de horarios.
- Expedientes de inasistencia habilitados 30 minutos después del horario y decisión administrativa.
- Disputas categorizadas con flujo `open → under_review → resolved/dismissed`.
- Panel móvil contextual en el detalle del trabajo.
- Cola y detalle administrativo para incidentes.

## Límites preservados

No se procesan pagos, reembolsos, penalidades, comisiones ni sanciones automáticas. Resolver una disputa no modifica reseñas, cuentas ni el estado del booking. Confirmar una inasistencia sí cancela el booking, conforme a la regla aprobada.

## Validación

- TypeScript móvil: aprobado.
- ESLint de los archivos móviles modificados: aprobado. El lint global conserva artefactos exportados fuera del código fuente y su caché local está bloqueada por permisos.
- Jest de booking: 17 pruebas aprobadas.
- TypeScript administrativo: aprobado con compilación incremental desactivada por bloqueo local del archivo `tsbuildinfo`.
- ESLint administrativo: aprobado; Vitest: 6 suites y 20 pruebas aprobadas.
- Migraciones locales (23 de diciembre de 2026): `supabase migration up --local` aplicó `20261220020000_push_webhook_prerequisites.sql` y `20261223010000_booking_exceptions.sql` sin errores y sin reiniciar la base local.
- Defecto MOD-17 corregido: `public.cancel_booking` fallaba en ejecución con `column reference "booking_id" is ambiguous`, porque la columna de salida `booking_id` de `RETURNS TABLE` coincidía con la columna sin calificar del `UPDATE` que retira la propuesta de reprogramación pendiente. Se calificó la referencia con el alias `proposal` en la migración. Como la migración ya estaba aplicada en la base local, se reemplazó allí la misma función con `CREATE OR REPLACE`, conservando permisos, `SECURITY DEFINER` y `search_path`. Una prueba manual dentro de una transacción revertida confirmó que la cancelación por el cliente ahora funciona: el booking queda cancelado, la propuesta pendiente pasa a `withdrawn` y se registran historial, notificación y auditoría.
- `supabase db lint --local`: sin errores en funciones de la aplicación. Queda una advertencia de MOD-17: `public.get_my_booking_operations` está marcada `STABLE` pero usa `clock_timestamp()`, que es volátil. Los demás errores y advertencias provienen de funciones de la extensión PostGIS en `extensions`.
- pgTAP (`supabase test db`): 29 archivos y 1207 pruebas aprobadas, sin fallos. `booking_exceptions.test.sql` aprobada; solo contiene comprobaciones estructurales, de seguridad y de contrato, por lo que no ejecutaba `cancel_booking`.
- TypeScript móvil, ESLint dirigido de los archivos de booking con `--no-cache` y Jest de booking (17 pruebas): aprobados de nuevo.
- TypeScript administrativo (`--incremental false`), ESLint administrativo y Vitest (6 suites y 20 pruebas): aprobados de nuevo.
- Volatilidad de `public.get_my_booking_operations` (23 de diciembre de 2026): se reemplazó `clock_timestamp()` por `statement_timestamp()` en la migración, conservando la clasificación `STABLE`. Como la migración ya estaba aplicada en la base local, se reemplazó allí la misma función con `CREATE OR REPLACE`, conservando permisos, `SECURITY DEFINER`, `search_path` y `STABLE`.
- `supabase db lint --local` posterior: ninguna función de `public`, `private` ni `backup` presenta errores ni advertencias. Los 6 errores restantes pertenecen a funciones de la extensión PostGIS en `extensions`.
- Cobertura pgTAP de comportamiento: `booking_exceptions.test.sql` pasó de `no_plan()` a `plan(129)` y ahora ejecuta las RPC de MOD-17 con fixtures que se revierten al final. Cubre la cancelación por cliente y por trabajador, con motivo guardado, propuesta pendiente retirada, historial, notificación y auditoría, además de motivos inválidos, participantes ajenos, bookings no programados y doble cancelación. Cubre propuesta, aceptación con cambio de `scheduled_at` e historial, rechazo, retiro, propuesta duplicada y actor incorrecto. Cubre el límite de 30 minutos para inasistencia, incluida la elegibilidad devuelta por `get_my_booking_operations`. Cubre la confirmación administrativa de inasistencia, que cancela el booking y retira la propuesta pendiente, y su desestimación, que lo deja programado, además del rechazo a usuarios no administradores, notas inválidas y transiciones obsoletas. Cubre la creación de disputas, la prevención de duplicados y la moderación `open → under_review → resolved/dismissed` sin alterar booking, reseñas ni cuentas. También verifica notificaciones, auditoría y que las llamadas fallidas no dejan cambios parciales.
- Las nuevas pruebas de comportamiento no expusieron defectos adicionales en el SQL de MOD-17.
- pgTAP (`supabase test db`) posterior: 29 archivos y 1317 pruebas aprobadas, sin fallos; `booking_exceptions.test.sql` aportó 129 pruebas.
- Migración remota: sigue sin ejecutarse.


