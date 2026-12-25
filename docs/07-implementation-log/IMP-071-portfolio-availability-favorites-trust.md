# IMP-071 — Fotos de trabajos, disponibilidad, favoritos e insignias

## Trazabilidad

- Módulos: `MOD-02`, `MOD-04`, `MOD-05`, `MOD-06`, `MOD-09`, `MOD-11` y `MOD-12`.
- Migración: `20261225010000_worker_showcase_availability_rebooking.sql`. Solo agrega o reemplaza funciones; no edita migraciones anteriores.
- Estado: aplicada en Supabase local y en `contratame-dev` (25 de diciembre de 2026). Incluida en la APK `1.2.0` (build 3).

## Qué cambia

1. **Fotos.** Hasta 4 por trabajador, con descripción opcional. El cliente las ve en «Trabajos realizados» y puede abrirlas a pantalla completa. Sin fotos, la sección no aparece.
2. **Disponibilidad.** Interruptor «Disponible hoy» en Inicio (modo trabajador) y en «Mis fotos y horario», junto con el horario semanal opcional. El cliente ve el estado y las horas en Explorar, Favoritos y el perfil.
3. **Favoritos y recontratación.** Corazón en tarjetas y perfil, con cambio inmediato y reversión si falla. Explorar abre Favoritos desde el encabezado. «Volver a contratar» abre la solicitud con trabajador y servicio elegidos.
4. **Confianza y reseñas.** Insignias «Trabajador verificado», «Mejor valorado» (promedio de 4,5 o más con al menos 3 reseñas) y trabajos completados. Aviso de reseña en Inicio, Solicitudes, Mis trabajos y el detalle del trabajo.

## Decisiones

- Se reutilizan `worker_portfolio_items`, `worker_availability` y `favorites`. La única tabla nueva es `worker_daily_availability`.
- Un trabajador aprobado puede cambiar solo sus fotos y su horario. Biografía, servicios, precios y zona siguen bloqueados. **Las fotos nuevas se publican sin revisión administrativa.**
- «Disponible hoy» nunca se supone. Sale del horario semanal o de una respuesta que vence al terminar el día en Bolivia. Pasada la última hora publicada, indica «No disponible hoy» salvo que el trabajador lo active. Sin horario ni respuesta, no se muestra nada.
- Los perfiles que ya tenían más de 4 fotos no pierden ninguna; el cliente ve las 4 primeras y no se admiten más.
- Se conserva «Trabajador verificado»: la aprobación no comprueba documentos de identidad.
- En Favoritos, «Volver a contratar» exige un trabajo completado con esa persona; si no lo hay, el botón es «Solicitar servicio».
- El aviso de reseña cerrado no vuelve hasta reiniciar la app, salvo que se complete otro trabajo.
- Mientras la migración no esté en el servidor, insignias nuevas, disponibilidad, corazones de las tarjetas, recontratación y aviso de reseña en listas permanecen ocultos.

## Seguridad

- RLS en la tabla nueva y funciones `SECURITY DEFINER` con `search_path = ''`, ejecutables solo por cuentas autenticadas y activas.
- Las cifras públicas se entregan únicamente para trabajadores elegibles, sin ubicación exacta ni datos del cliente.
- El límite de 4 fotos y la propiedad de cada archivo se validan en la base de datos y en Storage.

## Verificación

- pgTAP local: 31 archivos, 1406 pruebas correctas; 76 son de `showcase_availability_rebooking.test.sql`.
- `supabase db lint`: sin errores en `public` y `private`.
- Jest, TypeScript, ESLint, `git diff --check` y exportación Android de prueba: correctos.
- No probado: servidor remoto, APK, selector de fotos real ni teléfono Android.
